import assert from "node:assert/strict";
import test from "node:test";
import { isWhatsAppChatUrl, parseMatrix, publicMarketingConfig } from "../src/lib/marketing";

test("parseMatrix: tout coché par défaut, garde les cases décochées, ignore un JSON cassé", () => {
  assert.equal(parseMatrix(undefined).devis.tiktok, true);
  const m = parseMatrix('{"whatsapp":{"meta":false}}');
  assert.equal(m.whatsapp.meta, false);
  assert.equal(m.whatsapp.tiktok, true);
  assert.equal(m.contact.google, true);
  assert.deepEqual(parseMatrix("{oops"), parseMatrix(undefined));
  assert.equal(parseMatrix('{"devis":{"meta":"non"}}').devis.meta, true);
});

test("publicMarketingConfig écarte les ID invalides et les plateformes désactivées", () => {
  const c = publicMarketingConfig({
    facebook_pixel_id: "abc",
    tiktok_pixel_id: "CABCDEFGHIJ1",
    marketing_tiktok_enabled: "false",
    google_ads_id: "AW-123",
    google_ads_label_devis: "AbC-d_1",
    google_ads_label_contact: "bad label!",
  });
  assert.equal(c.metaPixelId, undefined);
  assert.equal(c.tiktokPixelId, undefined);
  assert.equal(c.googleAdsId, "AW-123");
  assert.deepEqual(c.googleLabels, { devis: "AbC-d_1" });
});

test("publicMarketingConfig garde les plateformes valides et actives", () => {
  const c = publicMarketingConfig({
    facebook_pixel_id: "123456789012345",
    tiktok_pixel_id: "CABCDEFGHIJ1",
    google_analytics_id: "G-ABC123",
    google_ads_label_devis: "AbC",
  });
  assert.equal(c.metaPixelId, "123456789012345");
  assert.equal(c.tiktokPixelId, "CABCDEFGHIJ1");
  assert.equal(c.ga4Id, "G-ABC123");
  assert.deepEqual(c.googleLabels, {}); // une étiquette sans ID Google Ads ne sert à rien
  assert.equal(publicMarketingConfig({ google_analytics_id: "G-ABC123", marketing_google_enabled: "false" }).ga4Id, undefined);
});

test("isWhatsAppChatUrl: discussions oui, groupe et chaîne non", () => {
  assert.equal(isWhatsAppChatUrl(new URL("https://wa.me/33600000000")), true);
  assert.equal(isWhatsAppChatUrl(new URL("https://api.whatsapp.com/send?phone=1")), true);
  assert.equal(isWhatsAppChatUrl(new URL("https://chat.whatsapp.com/AbC")), false);
  assert.equal(isWhatsAppChatUrl(new URL("https://whatsapp.com/channel/0029")), false);
});
