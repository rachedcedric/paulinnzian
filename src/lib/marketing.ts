// Ad-platform settings and event names shared by the browser and the server. No Node or Prisma import: it ships to the client.

export type ConversionAction = "whatsapp" | "devis" | "contact";
export type MarketingAction = ConversionAction | "purchase";
export type AdPlatform = "meta" | "tiktok" | "google";
export type ConversionMatrix = Record<ConversionAction, Record<AdPlatform, boolean>>;

export const CONVERSION_ACTIONS: readonly ConversionAction[] = ["whatsapp", "devis", "contact"];
export const AD_PLATFORMS: readonly AdPlatform[] = ["meta", "tiktok", "google"];

export const META_EVENTS: Record<MarketingAction, string> = {
  whatsapp: "Contact",
  devis: "Lead",
  contact: "Lead",
  purchase: "Purchase",
};
export const TIKTOK_EVENTS: Record<MarketingAction, string> = {
  whatsapp: "Contact",
  devis: "SubmitForm",
  contact: "SubmitForm",
  purchase: "CompletePayment",
};
export const GA4_EVENTS: Record<ConversionAction, string> = {
  whatsapp: "contact",
  devis: "generate_lead",
  contact: "generate_lead",
};

export const META_PIXEL_ID = /^\d{5,30}$/;
export const TIKTOK_PIXEL_ID = /^[A-Z0-9]{10,30}$/;
export const GOOGLE_ADS_ID = /^AW-\d+$/;
export const GOOGLE_ANALYTICS_ID = /^(G|GT)-[A-Z0-9-]+$/;
export const GOOGLE_ADS_LABEL = /^[A-Za-z0-9_-]{1,100}$/;

export const SITE_URL = "https://paulinnzian.com/";

/** Settings owned by the Marketing page; the Paramètres page never writes them. */
export const MARKETING_SETTING_KEYS = [
  "facebook_pixel_id",
  "google_ads_id",
  "google_analytics_id",
  "tiktok_pixel_id",
  "marketing_meta_enabled",
  "marketing_tiktok_enabled",
  "marketing_google_enabled",
  "google_ads_label_whatsapp",
  "google_ads_label_devis",
  "google_ads_label_contact",
  "marketing_matrix",
  "meta_test_event_code",
  "tiktok_test_event_code",
  "marketing_purchase_enabled",
] as const;
export type MarketingSettingKey = (typeof MARKETING_SETTING_KEYS)[number];

export function parseMatrix(raw: string | undefined): ConversionMatrix {
  let stored: unknown = null;
  try {
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    // A broken value falls back to everything ticked.
  }
  const matrix = {} as ConversionMatrix;
  for (const action of CONVERSION_ACTIONS) {
    const row = (stored as Record<string, Record<string, unknown> | undefined> | null)?.[action];
    matrix[action] = { meta: true, tiktok: true, google: true };
    for (const platform of AD_PLATFORMS) {
      const value = row?.[platform];
      if (typeof value === "boolean") matrix[action][platform] = value;
    }
  }
  return matrix;
}

export interface PublicMarketingConfig {
  metaPixelId?: string;
  tiktokPixelId?: string;
  googleAdsId?: string;
  ga4Id?: string;
  googleLabels: Partial<Record<ConversionAction, string>>;
  matrix: ConversionMatrix;
}

function validId(settings: Record<string, string>, key: string, pattern: RegExp, enabledKey: string) {
  const value = settings[key]?.trim();
  return settings[enabledKey] !== "false" && value && pattern.test(value) ? value : undefined;
}

/** What the browser may know: public pixel IDs and labels only, never a token. */
export function publicMarketingConfig(settings: Record<string, string>): PublicMarketingConfig {
  const googleAdsId = validId(settings, "google_ads_id", GOOGLE_ADS_ID, "marketing_google_enabled");
  const googleLabels: Partial<Record<ConversionAction, string>> = {};
  if (googleAdsId) {
    for (const action of CONVERSION_ACTIONS) {
      const label = settings[`google_ads_label_${action}`]?.trim();
      if (label && GOOGLE_ADS_LABEL.test(label)) googleLabels[action] = label;
    }
  }
  return {
    metaPixelId: validId(settings, "facebook_pixel_id", META_PIXEL_ID, "marketing_meta_enabled"),
    tiktokPixelId: validId(settings, "tiktok_pixel_id", TIKTOK_PIXEL_ID, "marketing_tiktok_enabled"),
    googleAdsId,
    ga4Id: validId(settings, "google_analytics_id", GOOGLE_ANALYTICS_ID, "marketing_google_enabled"),
    googleLabels,
    matrix: parseMatrix(settings.marketing_matrix),
  };
}

/** A link that opens a WhatsApp conversation; group and channel links are not a contact request. */
export function isWhatsAppChatUrl(url: URL) {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return host === "wa.me" || host === "api.whatsapp.com" || (host === "whatsapp.com" && url.pathname.startsWith("/send"));
}
