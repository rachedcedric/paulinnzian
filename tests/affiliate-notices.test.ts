import assert from "node:assert/strict";
import test from "node:test";
import { PARTNER_STORES_NOTICE, PROMO_NOTICE, noticeText } from "../src/lib/affiliate-notices";

test("une mention jamais réglée ou vidée affiche le texte par défaut", () => {
  assert.equal(noticeText(undefined, PARTNER_STORES_NOTICE), PARTNER_STORES_NOTICE);
  assert.equal(noticeText("   ", PARTNER_STORES_NOTICE), PARTNER_STORES_NOTICE);
});

test("la mention des pages promos nomme la boutique de la page", () => {
  assert.equal(
    noticeText(undefined, PROMO_NOTICE, "TEMU FRANCE"),
    "Liens affiliés : si vous achetez via ces liens, je reçois une petite commission, sans aucun surcoût pour vous. Les prix et les stocks peuvent changer sur TEMU FRANCE.",
  );
  assert.equal(noticeText("Promos {boutique} : prix {boutique} du jour.", PROMO_NOTICE, "SHEIN FRANCE"), "Promos SHEIN FRANCE : prix SHEIN FRANCE du jour.");
});

test("le texte de l'admin remplace le texte par défaut, sans espaces autour", () => {
  assert.equal(noticeText("  Liens partenaires rémunérés.  ", PARTNER_STORES_NOTICE), "Liens partenaires rémunérés.");
});
