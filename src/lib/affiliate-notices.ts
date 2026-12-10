// Affiliate-link notices, editable in Admin → Paramètres. Defaults are the texts the site showed before.
export const PARTNER_STORES_NOTICE =
  "Liens partenaires : une commission peut m'être versée, sans frais supplémentaires pour vous.";
export const PROMO_NOTICE =
  "Liens affiliés : si vous achetez via ces liens, je reçois une petite commission, sans aucun surcoût pour vous. Les prix et les stocks peuvent changer sur {boutique}.";

/** The owner's text, or the default when left empty (the disclosure never disappears); {boutique} becomes the store name. */
export function noticeText(saved: string | undefined, fallback: string, storeName = "") {
  return (saved?.trim() || fallback).replaceAll("{boutique}", storeName);
}
