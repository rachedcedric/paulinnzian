// Browser side of the ad conversions: fires the pixels and relays the same event id to the server, so each platform counts the action once.
import { GA4_EVENTS, META_EVENTS, TIKTOK_EVENTS, type ConversionAction, type PublicMarketingConfig } from "@/lib/marketing";
import type { ConversionContext } from "@/lib/validations";
import { readVisitEntry } from "@/components/analytics/site-events";

type AdWindow = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  ttq?: { track?: (...args: unknown[]) => void };
};

// Set by MarketingTracking: stays null until the visitor accepts the marketing cookies.
let activeConfig: PublicMarketingConfig | null = null;

export function setConversionConfig(config: PublicMarketingConfig | null) {
  activeConfig = config;
}

function readCookie(name: string) {
  const part = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : undefined;
}

const clip = (value: string | null | undefined, max: number) => (value ? value.slice(0, max) : undefined);

/** The ids a conversion carries, or null without consent, without config, or on the admin pages. */
export function prepareConversion(): ConversionContext | null {
  if (!activeConfig || window.location.pathname.startsWith("/admin") || typeof crypto?.randomUUID !== "function") return null;
  const landing = new URLSearchParams(readVisitEntry()?.q ?? "");
  const fbclid = landing.get("fbclid");
  return {
    id: crypto.randomUUID(),
    u: window.location.href.slice(0, 1_000),
    fbp: clip(readCookie("_fbp"), 200),
    // Meta's own cookie wins; without it, the fbc value is rebuilt from the ad click id the visit landed with.
    fbc: clip(readCookie("_fbc") ?? (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined), 500),
    ttp: clip(readCookie("_ttp"), 200),
    ttclid: clip(landing.get("ttclid"), 500),
  };
}

export function firePixels(action: ConversionAction, eventId: string) {
  const config = activeConfig;
  if (!config) return;
  const w = window as AdWindow;
  const ticked = config.matrix[action];
  if (config.metaPixelId && ticked.meta) w.fbq?.("track", META_EVENTS[action], {}, { eventID: eventId });
  if (config.tiktokPixelId && ticked.tiktok) w.ttq?.track?.(TIKTOK_EVENTS[action], {}, { event_id: eventId });
  if (ticked.google) {
    const label = config.googleLabels[action];
    if (config.googleAdsId && label) w.gtag?.("event", "conversion", { send_to: `${config.googleAdsId}/${label}` });
    if (config.ga4Id) w.gtag?.("event", GA4_EVENTS[action]);
  }
}

export function trackWhatsAppClick(action: "whatsapp" | "devis") {
  const context = prepareConversion();
  const config = activeConfig;
  if (!context || !config) return;
  firePixels(action, context.id);
  // The server relay serves Meta and TikTok only; Google stays in the browser.
  const ticked = config.matrix[action];
  if (!(config.metaPixelId && ticked.meta) && !(config.tiktokPixelId && ticked.tiktok)) return;
  const body = JSON.stringify({ a: action, ...context });
  if (!navigator.sendBeacon?.("/api/conversions", body)) {
    fetch("/api/conversions", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}
