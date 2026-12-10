import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// sendOrderPurchase sends the amount, phone, e-mail, city and country (spec 8.5): the notice names each one.
test("la page Confidentialité cite toutes les données envoyées pour une commande", () => {
  const page = readFileSync(new URL("../src/app/confidentialite/page.tsx", import.meta.url), "utf8");
  const ordersItem = page.split("\n").find((line) => line.includes("<li>Commandes")) ?? "";
  for (const word of ["montant", "téléphone", "e-mail", "ville", "pays"]) {
    assert.ok(ordersItem.includes(word), `la ligne Commandes ne cite pas « ${word} »`);
  }
});
