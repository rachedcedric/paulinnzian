// Server-side request bodies for the Meta Conversions API and the TikTok Events API 2.0. Pure: no network, no database.
import { createHash } from "node:crypto";
import { OFFICIAL_FCFA_PER_EUR } from "@/lib/order-list";
import { META_EVENTS, SITE_URL, TIKTOK_EVENTS, type ConversionMatrix, type MarketingAction } from "@/lib/marketing";

export type CountryCode = "ci" | "sn" | "fr";

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function plain(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function countryCode(destinationCountry: string | null | undefined): CountryCode | null {
  const name = plain(destinationCountry ?? "");
  if (name.includes("ivoire")) return "ci";
  if (name.includes("senegal")) return "sn";
  if (name.includes("france")) return "fr";
  return null;
}

/** International number as digits only (country code first), or null when the country cannot be told. */
export function phoneDigits(raw: string, country?: CountryCode | null) {
  const compact = raw.replace(/[\s.\-()]/g, "");
  if (/^(\+|00)\d{8,15}$/.test(compact)) return compact.replace(/^(\+|00)/, "");
  if (!/^\d+$/.test(compact)) return null;
  if (country === "ci" && compact.length === 10) return `225${compact}`;
  if (country === "sn" && compact.length === 9) return `221${compact}`;
  if (country === "fr" && compact.length === 10 && compact.startsWith("0")) return `33${compact.slice(1)}`;
  const prefixed =
    (compact.startsWith("225") && compact.length === 13) ||
    (compact.startsWith("221") && compact.length === 12) ||
    (compact.startsWith("33") && compact.length === 11);
  return prefixed ? compact : null;
}

export function normalizeCity(city: string) {
  return plain(city).replace(/[^a-z]/g, "");
}

export function fcfaToEur(amountFcfa: number) {
  return Math.round((amountFcfa / OFFICIAL_FCFA_PER_EUR) * 100) / 100;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Meta refuses a whole request holding an event older than 7 days, so older orders are never sent.
 * Both dates count: the owner can record today an order dated weeks ago.
 */
export function purchaseEligible(
  order: { amount: number | null; purchaseSentAt: Date | null; createdAt: Date; orderDate: Date },
  now: Date,
) {
  return (
    order.amount != null &&
    order.amount > 0 &&
    order.purchaseSentAt === null &&
    now.getTime() - order.createdAt.getTime() < SEVEN_DAYS_MS &&
    now.getTime() - order.orderDate.getTime() < SEVEN_DAYS_MS
  );
}

/**
 * "close" marks an order recorded while sending is off (switch off or no platform set up) as handled,
 * so switching on later never reports orders taken before the owner validated the privacy text.
 */
export function purchaseDecision(order: Parameters<typeof purchaseEligible>[0], sendingOn: boolean, now: Date): "send" | "close" | "skip" {
  if (order.amount == null || order.amount <= 0 || order.purchaseSentAt !== null) return "skip";
  if (!sendingOn) return "close";
  return purchaseEligible(order, now) ? "send" : "skip";
}

export interface ConversionUser {
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  ttp?: string;
  ttclid?: string;
  email?: string;
  phoneDigits?: string;
  city?: string;
  country?: CountryCode;
}

export interface ConversionEvent {
  action: MarketingAction | "test";
  eventId: string;
  /** Unix time in seconds. */
  eventTime: number;
  url?: string;
  valueEur?: number;
  user: ConversionUser;
}

function defined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));
}

function eventName(names: Record<MarketingAction, string>, action: ConversionEvent["action"]) {
  return names[action === "test" ? "whatsapp" : action];
}

function cleanEmail(email: string | undefined) {
  return email?.trim().toLowerCase() || undefined;
}

export function buildMetaBody(event: ConversionEvent, testCode?: string) {
  const { user } = event;
  const email = cleanEmail(user.email);
  const hashed = (value: string | undefined) => (value ? [sha256(value)] : undefined);
  const website = event.action !== "purchase";
  const item = defined({
    event_name: eventName(META_EVENTS, event.action),
    event_time: event.eventTime,
    event_id: event.eventId,
    // A sale closed in a WhatsApp conversation, not on the site.
    action_source: website ? "website" : "chat",
    event_source_url: website ? event.url ?? SITE_URL : undefined,
    user_data: defined({
      client_ip_address: user.ip,
      client_user_agent: user.userAgent,
      fbp: user.fbp,
      fbc: user.fbc,
      em: hashed(email),
      ph: hashed(user.phoneDigits),
      external_id: hashed(user.phoneDigits),
      ct: hashed(user.city),
      country: hashed(user.country),
    }),
    custom_data: event.valueEur !== undefined ? { currency: "EUR", value: event.valueEur } : undefined,
  });
  return defined({ data: [item], test_event_code: testCode || undefined });
}

export function buildTikTokBody(event: ConversionEvent, pixelId: string, testCode?: string) {
  const { user } = event;
  const email = cleanEmail(user.email);
  const item = {
    event: eventName(TIKTOK_EVENTS, event.action),
    event_time: event.eventTime,
    event_id: event.eventId,
    user: defined({
      ip: user.ip,
      user_agent: user.userAgent,
      ttp: user.ttp,
      ttclid: user.ttclid,
      email: email ? sha256(email) : undefined,
      // TikTok hashes the E.164 form, with its leading "+".
      phone: user.phoneDigits ? sha256(`+${user.phoneDigits}`) : undefined,
      external_id: user.phoneDigits ? sha256(user.phoneDigits) : undefined,
    }),
    page: { url: event.url ?? SITE_URL },
    properties: event.valueEur !== undefined ? { currency: "EUR", value: event.valueEur } : {},
  };
  return defined({ event_source: "web", event_source_id: pixelId, test_event_code: testCode || undefined, data: [item] });
}

export type ServerPlatform = "meta" | "tiktok";

/** Configured platforms that receive this action: the matrix filters site conversions; purchases and tests always go. */
export function sendTargets(
  config: { meta?: unknown; tiktok?: unknown; matrix: ConversionMatrix },
  action: ConversionEvent["action"],
  only?: ServerPlatform,
): ServerPlatform[] {
  return (["meta", "tiktok"] as const).filter((platform) => {
    if (!config[platform] || (only && only !== platform)) return false;
    return action === "purchase" || action === "test" || config.matrix[action][platform];
  });
}

export type SendStatus = "sent" | "rejected" | "error";

export function classifyResponse(platform: "meta" | "tiktok", httpStatus: number, body: unknown): { status: SendStatus; error?: string } {
  const reply = (body ?? {}) as { error?: { message?: unknown }; code?: unknown; message?: unknown };
  const cut = (text: string) => text.slice(0, 300);
  const ok = httpStatus >= 200 && httpStatus < 300;
  const refused = httpStatus >= 400 && httpStatus < 500;

  if (platform === "tiktok" && ok) {
    return reply.code === 0 ? { status: "sent" } : { status: "rejected", error: cut(`${String(reply.code)} ${String(reply.message ?? "")}`.trim()) };
  }
  if (ok) return { status: "sent" };

  const message = platform === "meta" ? reply.error?.message : reply.message;
  if (refused) return { status: "rejected", error: cut(typeof message === "string" ? message : `HTTP ${httpStatus}`) };
  return { status: "error", error: httpStatus ? `HTTP ${httpStatus}` : "Pas de réponse" };
}
