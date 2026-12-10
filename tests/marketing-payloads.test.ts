import assert from "node:assert/strict";
import test from "node:test";
import {
  buildMetaBody,
  buildTikTokBody,
  classifyResponse,
  countryCode,
  fcfaToEur,
  normalizeCity,
  phoneDigits,
  purchaseDecision,
  purchaseEligible,
  sendTargets,
  sha256,
} from "../src/lib/marketing-payloads";
import { parseMatrix } from "../src/lib/marketing";

test("sendTargets: plateformes configurées, filtrées par la matrice sauf achat et essai", () => {
  const matrix = parseMatrix('{"whatsapp":{"meta":false}}');
  const both = { meta: {}, tiktok: {}, matrix };
  assert.deepEqual(sendTargets(both, "whatsapp"), ["tiktok"]);
  assert.deepEqual(sendTargets(both, "devis"), ["meta", "tiktok"]);
  assert.deepEqual(sendTargets({ tiktok: {}, matrix }, "contact"), ["tiktok"]);
  assert.deepEqual(sendTargets(both, "purchase"), ["meta", "tiktok"]);
  assert.deepEqual(sendTargets(both, "test", "meta"), ["meta"]);
  assert.deepEqual(sendTargets({ tiktok: {}, matrix }, "test", "meta"), []);
});

type Item = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

test("phoneDigits met le numéro au format international", () => {
  assert.equal(phoneDigits("07 07 07 07 07", "ci"), "2250707070707");
  assert.equal(phoneDigits("+225 07 07 07 07 07"), "2250707070707");
  assert.equal(phoneDigits("00221 77 123 45 67"), "221771234567");
  assert.equal(phoneDigits("77 123 45 67", "sn"), "221771234567");
  assert.equal(phoneDigits("06 12 34 56 78", "fr"), "33612345678");
  assert.equal(phoneDigits("2250707070707"), "2250707070707");
  assert.equal(phoneDigits("06 12 34 56 78", null), null); // ambigu : France ou Côte d'Ivoire
  assert.equal(phoneDigits("abc"), null);
});

test("countryCode, normalizeCity, fcfaToEur", () => {
  assert.equal(countryCode("Côte d'Ivoire"), "ci");
  assert.equal(countryCode("Sénégal"), "sn");
  assert.equal(countryCode("Mali"), null);
  assert.equal(countryCode(null), null);
  assert.equal(normalizeCity(" Grand-Bassam "), "grandbassam");
  assert.equal(normalizeCity("Thiès"), "thies");
  assert.equal(fcfaToEur(655960), 1000);
  assert.equal(fcfaToEur(10000), 15.24);
});

test("purchaseEligible: montant, jamais envoyé, moins de 7 jours", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const recent = new Date("2026-12-08T12:00:00Z");
  assert.equal(purchaseEligible({ amount: 50000, purchaseSentAt: null, createdAt: recent, orderDate: recent }, now), true);
  assert.equal(purchaseEligible({ amount: null, purchaseSentAt: null, createdAt: recent, orderDate: recent }, now), false);
  assert.equal(purchaseEligible({ amount: 0, purchaseSentAt: null, createdAt: recent, orderDate: recent }, now), false);
  assert.equal(purchaseEligible({ amount: 50000, purchaseSentAt: recent, createdAt: recent, orderDate: recent }, now), false);
  assert.equal(purchaseEligible({ amount: 50000, purchaseSentAt: null, createdAt: new Date("2026-12-02T12:00:00Z"), orderDate: recent }, now), false);
});

test("purchaseEligible: une commande saisie aujourd'hui mais datée d'il y a plus de 7 jours n'est pas envoyée", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const backdated = { amount: 65596, purchaseSentAt: null, createdAt: now, orderDate: new Date("2026-11-15T00:00:00Z") };
  assert.equal(purchaseEligible(backdated, now), false);
  assert.equal(purchaseEligible({ ...backdated, orderDate: new Date("2026-12-09T00:00:00Z") }, now), true);
});

test("buildMetaBody: achat en messagerie, données hachées, valeur en euros", () => {
  const body = buildMetaBody({
    action: "purchase",
    eventId: "order-x",
    eventTime: 1_800_000_000,
    valueEur: 76.22,
    user: { phoneDigits: "2250707070707", email: " A@B.fr ", city: "abidjan", country: "ci" },
  });
  const e = (body.data as Item[])[0];
  assert.equal(e.event_name, "Purchase");
  assert.equal(e.event_id, "order-x");
  assert.equal(e.event_time, 1_800_000_000);
  assert.equal(e.action_source, "chat");
  assert.equal(e.event_source_url, undefined);
  assert.deepEqual(e.user_data.ph, [sha256("2250707070707")]);
  assert.deepEqual(e.user_data.external_id, [sha256("2250707070707")]);
  assert.deepEqual(e.user_data.em, [sha256("a@b.fr")]);
  assert.deepEqual(e.user_data.ct, [sha256("abidjan")]);
  assert.deepEqual(e.user_data.country, [sha256("ci")]);
  assert.equal(e.user_data.client_ip_address, undefined);
  assert.deepEqual(e.custom_data, { currency: "EUR", value: 76.22 });
  assert.equal("test_event_code" in body, false);
});

test("buildMetaBody: clic WhatsApp du site, identifiants en clair, code de test", () => {
  const body = buildMetaBody(
    { action: "whatsapp", eventId: "u1", eventTime: 1, url: "https://paulinnzian.com/tarifs", user: { ip: "1.2.3.4", userAgent: "UA", fbp: "fb.1.1.2" } },
    "TEST1",
  );
  const e = (body.data as Item[])[0];
  assert.equal(e.event_name, "Contact");
  assert.equal(e.action_source, "website");
  assert.equal(e.event_source_url, "https://paulinnzian.com/tarifs");
  assert.equal(e.user_data.client_ip_address, "1.2.3.4");
  assert.equal(e.user_data.client_user_agent, "UA");
  assert.equal(e.user_data.fbp, "fb.1.1.2");
  assert.equal(e.user_data.fbc, undefined);
  assert.equal(e.custom_data, undefined);
  assert.equal(body.test_event_code, "TEST1");
  assert.equal((buildMetaBody({ action: "test", eventId: "t", eventTime: 1, url: "https://paulinnzian.com/", user: {} }).data as Item[])[0].event_name, "Contact");
});

test("buildTikTokBody: format Events API 2.0, téléphone en +E.164 haché", () => {
  const body = buildTikTokBody(
    { action: "purchase", eventId: "order-x", eventTime: 1, valueEur: 10, user: { phoneDigits: "221771234567", email: "x@y.sn" } },
    "CPIXEL1234",
  );
  assert.equal(body.event_source, "web");
  assert.equal(body.event_source_id, "CPIXEL1234");
  assert.equal("test_event_code" in body, false);
  const e = (body.data as Item[])[0];
  assert.equal(e.event, "CompletePayment");
  assert.equal(e.event_id, "order-x");
  assert.equal(e.user.phone, sha256("+221771234567"));
  assert.equal(e.user.external_id, sha256("221771234567"));
  assert.equal(e.user.email, sha256("x@y.sn"));
  assert.deepEqual(e.properties, { currency: "EUR", value: 10 });
  assert.equal(e.page.url, "https://paulinnzian.com/");
  const visitor = buildTikTokBody(
    { action: "devis", eventId: "v", eventTime: 1, url: "https://paulinnzian.com/devis-achat", user: { ip: "1.2.3.4", userAgent: "UA", ttclid: "E.C.P.x" } },
    "CPIXEL1234",
    "TEST9",
  );
  const v = (visitor.data as Item[])[0];
  assert.equal(v.event, "SubmitForm");
  assert.deepEqual(v.user, { ip: "1.2.3.4", user_agent: "UA", ttclid: "E.C.P.x" });
  assert.equal(visitor.test_event_code, "TEST9");
});

test("classifyResponse range chaque réponse en envoyé, refusé ou erreur", () => {
  assert.equal(classifyResponse("meta", 200, { events_received: 1 }).status, "sent");
  assert.deepEqual(classifyResponse("meta", 400, { error: { message: "Invalid OAuth access token" } }), {
    status: "rejected",
    error: "Invalid OAuth access token",
  });
  assert.equal(classifyResponse("meta", 503, null).status, "error");
  assert.equal(classifyResponse("tiktok", 200, { code: 0, message: "OK" }).status, "sent");
  assert.deepEqual(classifyResponse("tiktok", 200, { code: 40001, message: "Access token invalid" }), {
    status: "rejected",
    error: "40001 Access token invalid",
  });
  assert.equal(classifyResponse("tiktok", 0, null).status, "error");
  assert.equal(classifyResponse("meta", 400, { error: { message: "x".repeat(400) } }).error?.length, 300);
});

test("purchaseDecision: une commande enregistrée pendant que l'envoi est coupé n'est jamais envoyée plus tard", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const order = { amount: 50000, purchaseSentAt: null, createdAt: now, orderDate: now };
  assert.equal(purchaseDecision(order, false, now), "close");
  assert.equal(purchaseDecision(order, true, now), "send");
  assert.equal(purchaseDecision({ ...order, purchaseSentAt: now }, true, now), "skip");
  assert.equal(purchaseDecision({ ...order, amount: null }, false, now), "skip");
  assert.equal(purchaseDecision({ ...order, orderDate: new Date("2026-11-15T00:00:00Z") }, true, now), "skip");
});
