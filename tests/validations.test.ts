import assert from "node:assert/strict";
import test from "node:test";
import {
  conversionBeaconSchema,
  entityIdSchema,
  exchangeRateUpdateSchema,
  marketingSettingsSchema,
  orderSchema,
  orderWeightSchema,
  shippingRateUpdateSchema,
  storeSchema,
  trackingEventSchema,
  trackingLookupSchema,
} from "../src/lib/validations";
import { MARKETING_SETTING_KEYS } from "../src/lib/marketing";

test("entity IDs accept application IDs and reject unsafe input", () => {
  assert.equal(entityIdSchema.safeParse("cm123_example-ID").success, true);
  assert.equal(entityIdSchema.safeParse("../admin").success, false);
  assert.equal(entityIdSchema.safeParse("id' OR 1=1").success, false);
  assert.equal(entityIdSchema.safeParse("a".repeat(129)).success, false);
});

test("tracking lookups normalize valid values and reject oversized input", () => {
  assert.equal(trackingLookupSchema.parse(" pnz-2026-001 "), "PNZ-2026-001");
  assert.equal(trackingLookupSchema.safeParse("PNZ 2026").success, false);
  assert.equal(trackingLookupSchema.safeParse("x".repeat(101)).success, false);
});

test("tariff updates reject non-finite and out-of-range values", () => {
  assert.equal(exchangeRateUpdateSchema.safeParse({ id: "shein-rate", rate: 655 }).success, true);
  assert.equal(exchangeRateUpdateSchema.safeParse({ id: "shein-rate", rate: Number.NaN }).success, false);
  assert.equal(exchangeRateUpdateSchema.safeParse({ id: "shein-rate", rate: -1 }).success, false);
  assert.equal(shippingRateUpdateSchema.safeParse({ id: "luxe", percentage: 101 }).success, false);
  assert.equal(shippingRateUpdateSchema.safeParse({ id: "standard", price: 9_800 }).success, true);
});

test("store links must be http(s): they are rendered as hrefs", () => {
  const store = { name: "Temu", slug: "temu", category: "Marketplace", websiteUrl: "https://www.temu.com/fr" };
  assert.equal(storeSchema.safeParse(store).success, true);
  assert.equal(storeSchema.safeParse({ ...store, websiteUrl: "javascript:alert(1)" }).success, false);
});

test("orders and tracking events require valid business dates", () => {
  const order = {
    trackingNumber: "pnz-2026-001",
    customerName: "Client Test",
    customerPhone: "+2250700000000",
    destinationCity: "Abidjan",
    destinationCountry: "Côte d'Ivoire",
    status: "PENDING",
    orderDate: "2026-08-10",
  };
  assert.equal(orderSchema.parse(order).trackingNumber, "PNZ-2026-001");
  assert.equal(orderSchema.parse(order).articleType, "STANDARD");
  assert.equal(orderSchema.safeParse({ ...order, status: "SHIPPED_PARIS", articleType: "LUXE" }).success, true);
  assert.equal(orderSchema.safeParse({ ...order, articleType: "GOLD" }).success, false);
  assert.equal(orderSchema.safeParse({ ...order, shippingRateId: "id' OR 1=1" }).success, false);
  assert.equal(orderSchema.parse({ ...order, weight: "" }).weight, undefined);
  assert.equal(orderSchema.safeParse({ ...order, orderDate: "10/08/2026" }).success, false);
  assert.equal(orderWeightSchema.parse({
    orderId: "order-1",
    weight: "1.3",
    weightAddedAt: "2026-09-19",
  }).weightAddedAt, "2026-09-19T12:00:00");
  assert.equal(orderWeightSchema.safeParse({
    orderId: "order-1",
    weight: 0,
    weightAddedAt: "2026-09-19",
  }).success, false);
  assert.equal(orderWeightSchema.safeParse({
    orderId: "order-1",
    weight: 1.3,
    weightAddedAt: "19/09/2026",
  }).success, false);
  assert.equal(trackingEventSchema.safeParse({
    orderId: "order-1",
    status: "PURCHASED",
    title: "Commande achetée",
    eventDate: "2026-08-10T12:30",
  }).success, true);
  assert.equal(trackingEventSchema.parse({
    orderId: "order-1",
    status: "PURCHASED",
    title: "Commande achetée",
    eventDate: "2026-08-12",
  }).eventDate, "2026-08-12T12:00:00");
});

test("conversionBeaconSchema n'accepte que whatsapp et devis", () => {
  const base = { id: "3f1c9a8e-2b4d-4c6e-8f0a-1b2c3d4e5f60", u: "https://paulinnzian.com/" };
  assert.equal(conversionBeaconSchema.safeParse({ ...base, a: "whatsapp" }).success, true);
  assert.equal(conversionBeaconSchema.safeParse({ ...base, a: "contact" }).success, false);
  assert.equal(conversionBeaconSchema.safeParse({ ...base, a: "purchase" }).success, false);
  assert.equal(conversionBeaconSchema.safeParse({ ...base, a: "devis", id: "pas-un-uuid" }).success, false);
});

test("marketingSettingsSchema", () => {
  assert.equal(marketingSettingsSchema.safeParse({ facebook_pixel_id: "123456789012345", google_ads_label_devis: "AbC-d_1" }).success, true);
  assert.equal(marketingSettingsSchema.safeParse({ facebook_pixel_id: "abc" }).success, false);
  assert.equal(marketingSettingsSchema.safeParse({ marketing_purchase_enabled: "oui" }).success, false);
  assert.equal(marketingSettingsSchema.safeParse({ meta_test_event_code: "TEST 1;" }).success, false);
  assert.equal(marketingSettingsSchema.safeParse({ facebook_pixel_id: "" }).success, true);
});

test("marketingSettingsSchema accepte la page Marketing d'une installation neuve", () => {
  // adminGetMarketing renvoie "" pour chaque réglage jamais enregistré ; la page les renvoie tels quels.
  const fresh = Object.fromEntries(MARKETING_SETTING_KEYS.map((key) => [key, ""]));
  const result = marketingSettingsSchema.safeParse({ ...fresh, marketing_matrix: "{}" });
  assert.deepEqual(result.success ? [] : result.error.issues.map((issue) => issue.path[0]), []);
});
