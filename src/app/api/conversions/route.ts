import { after } from "next/server";
import { sendConversion } from "@/lib/marketing-send";
import { consumeRateLimit, getRequestFingerprint } from "@/lib/rate-limit";
import { isBot } from "@/lib/site-stats";
import { conversionBeaconSchema } from "@/lib/validations";

const HOUR_MS = 60 * 60 * 1000;
const noContent = () => new Response(null, { status: 204 });
const badRequest = () => new Response(null, { status: 400 });
const bareHost = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** A visitor's WhatsApp click or quote, relayed to Meta and TikTok with the same event id as the browser pixel. */
export async function POST(request: Request) {
  const userAgent = request.headers.get("user-agent") ?? "";
  if (isBot(userAgent)) return noContent();

  const body = await request.text();
  if (body.length > 2_000) return new Response(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return badRequest();
  }
  const parsed = conversionBeaconSchema.safeParse(json);
  if (!parsed.success) return badRequest();
  const beacon = parsed.data;

  const ownHost = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0];
  if (bareHost(new URL(beacon.u).hostname) !== bareHost(ownHost)) return badRequest();

  // The per-visitor key comes from X-Forwarded-For, which a client can forge; the site-wide cap bounds what a forger can send to the ad platforms.
  const site = await consumeRateLimit("conversions-global", "all", 1_000, HOUR_MS);
  if (!site.allowed) return noContent();
  const ip = await getRequestFingerprint();
  const limit = await consumeRateLimit("conversions", ip, 30, HOUR_MS);
  if (!limit.allowed) return noContent();

  after(() =>
    sendConversion(
      {
        action: beacon.a,
        eventId: beacon.id,
        eventTime: Math.floor(Date.now() / 1000),
        url: beacon.u,
        user: {
          ip: ip === "unknown" ? undefined : ip,
          userAgent,
          fbp: beacon.fbp,
          fbc: beacon.fbc,
          ttp: beacon.ttp,
          ttclid: beacon.ttclid,
        },
      },
      "visitor",
    ),
  );
  return noContent();
}
