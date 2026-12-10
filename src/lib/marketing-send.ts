// Sends conversions to Meta and TikTok from the server and records each send. Called inside after(): never blocks a response, never throws.
import { prisma } from "@/lib/db";
import { getCachedSiteSettings } from "@/lib/site-settings";
import { orderShippingFee } from "@/lib/order-list";
import { META_PIXEL_ID, TIKTOK_PIXEL_ID, parseMatrix, type ConversionMatrix } from "@/lib/marketing";
import {
  buildMetaBody,
  buildTikTokBody,
  classifyResponse,
  countryCode,
  fcfaToEur,
  normalizeCity,
  phoneDigits,
  purchaseDecision,
  sendTargets,
  type ConversionEvent,
  type SendStatus,
  type ServerPlatform,
} from "@/lib/marketing-payloads";

export const SECRET_KEYS = ["meta_capi_token", "tiktok_events_token"] as const;
export type SecretKey = (typeof SECRET_KEYS)[number];

const META_GRAPH_VERSION = "v27.0";
const TIKTOK_EVENTS_URL = "https://business-api.tiktok.com/open_api/v1.3/event/track/";
const LOG_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

interface PlatformConfig {
  pixelId: string;
  token: string;
  testCode?: string;
}

export interface MarketingServerConfig {
  meta?: PlatformConfig;
  tiktok?: PlatformConfig;
  matrix: ConversionMatrix;
  purchaseEnabled: boolean;
}

export async function getMarketingServerConfig(): Promise<MarketingServerConfig> {
  const [settings, secrets] = await Promise.all([getCachedSiteSettings(), prisma.integrationSecret.findMany()]);
  const platform = (idKey: string, pattern: RegExp, enabledKey: string, tokenKey: SecretKey, testKey: string) => {
    const pixelId = settings[idKey]?.trim();
    const token = secrets.find((secret) => secret.key === tokenKey)?.value.trim();
    if (settings[enabledKey] === "false" || !pixelId || !pattern.test(pixelId) || !token) return undefined;
    return { pixelId, token, testCode: settings[testKey]?.trim() || undefined };
  };
  return {
    meta: platform("facebook_pixel_id", META_PIXEL_ID, "marketing_meta_enabled", "meta_capi_token", "meta_test_event_code"),
    tiktok: platform("tiktok_pixel_id", TIKTOK_PIXEL_ID, "marketing_tiktok_enabled", "tiktok_events_token", "tiktok_test_event_code"),
    matrix: parseMatrix(settings.marketing_matrix),
    purchaseEnabled: settings.marketing_purchase_enabled === "true",
  };
}

/** One POST with a 5 s timeout, retried once after 1 s on a network error or a 5xx. */
async function postJson(url: string, body: unknown, headers: Record<string, string>) {
  for (let attempt = 0; ; attempt++) {
    let httpStatus = 0;
    let reply: unknown = null;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5_000),
      });
      httpStatus = response.status;
      reply = await response.json().catch(() => null);
    } catch {
      // Network error or timeout: httpStatus stays 0.
    }
    if (attempt === 0 && (httpStatus === 0 || httpStatus >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      continue;
    }
    return { httpStatus, reply };
  }
}

async function logSend(
  platform: ServerPlatform,
  event: ConversionEvent,
  origin: string,
  httpStatus: number,
  result: { status: SendStatus; error?: string },
  orderRef?: string,
) {
  try {
    await prisma.marketingEvent.create({
      data: {
        platform,
        action: event.action,
        origin,
        status: result.status,
        httpStatus: httpStatus || null,
        error: result.error ?? null,
        orderRef: orderRef ?? null,
      },
    });
    // shortcut: purge on ~1 write in 50 instead of a scheduled job, fine at a few hundred sends a day; move to a cron if volume grows.
    if (Math.random() < 0.02) {
      await prisma.marketingEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - LOG_RETENTION_MS) } } });
    }
  } catch {
    // A journal failure must not hide the send result.
  }
}

export async function sendConversion(
  event: ConversionEvent,
  origin: "visitor" | "admin" | "test",
  options: { orderRef?: string; only?: ServerPlatform } = {},
): Promise<{ platform: ServerPlatform; status: SendStatus; error?: string }[]> {
  try {
    const config = await getMarketingServerConfig();
    return await Promise.all(
      sendTargets(config, event.action, options.only).map(async (platform) => {
        const target = config[platform] as PlatformConfig; // sendTargets keeps configured platforms only
        // The test code rides only on the admin's test button: on a real send it would keep the event out of the reports.
        const testCode = origin === "test" ? target.testCode : undefined;
        const { httpStatus, reply } =
          platform === "meta"
            ? await postJson(
                // This URL carries the token: never log it.
                `https://graph.facebook.com/${META_GRAPH_VERSION}/${target.pixelId}/events?access_token=${encodeURIComponent(target.token)}`,
                buildMetaBody(event, testCode),
                {},
              )
            : await postJson(TIKTOK_EVENTS_URL, buildTikTokBody(event, target.pixelId, testCode), { "Access-Token": target.token });
        const result = classifyResponse(platform, httpStatus, reply);
        await logSend(platform, event, origin, httpStatus, result, options.orderRef);
        return { platform, ...result };
      }),
    );
  } catch {
    return [];
  }
}

/** Reports a recorded order once, as a sale closed on WhatsApp, when the owner has switched it on. */
export async function sendOrderPurchase(orderId: string): Promise<void> {
  try {
    const config = await getMarketingServerConfig();
    const sendingOn = config.purchaseEnabled && Boolean(config.meta || config.tiktok);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true, trackingNumber: true, amount: true, purchaseSentAt: true, createdAt: true, orderDate: true,
        articleType: true, weight: true, kgRate: true, luxePercent: true,
        customerPhone: true, customerEmail: true, destinationCity: true, destinationCountry: true,
      },
    });
    const now = new Date();
    const decision = order ? purchaseDecision(order, sendingOn, now) : "skip";
    if (decision === "skip") return;

    // Claim the order first, so two saves in a row cannot both report it; "close" claims without sending.
    const claimed = await prisma.order.updateMany({ where: { id: orderId, purchaseSentAt: null }, data: { purchaseSentAt: now } });
    if (claimed.count !== 1 || decision === "close" || !order) return;

    const country = countryCode(order.destinationCountry);
    await sendConversion(
      {
        action: "purchase",
        eventId: `order-${order.id}`,
        eventTime: Math.floor(now.getTime() / 1000),
        valueEur: fcfaToEur((order.amount ?? 0) + orderShippingFee(order)),
        user: {
          email: order.customerEmail ?? undefined,
          phoneDigits: phoneDigits(order.customerPhone, country) ?? undefined,
          city: normalizeCity(order.destinationCity) || undefined,
          country: country ?? undefined,
        },
      },
      "admin",
      { orderRef: order.trackingNumber },
    );
  } catch {
    // Never breaks the order save.
  }
}
