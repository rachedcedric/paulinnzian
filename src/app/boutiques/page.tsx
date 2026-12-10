import type { Metadata } from "next";
import { StoresClient } from "./StoresClient";
import { getSiteSettings, getStores } from "@/actions/public";
import { PARTNER_STORES_NOTICE, noticeText } from "@/lib/affiliate-notices";

export const revalidate = 300;

export const metadata: Metadata = {
  alternates: { canonical: "/boutiques" },
  title: "Boutiques en ligne",
  description: "Découvrez toutes les boutiques européennes sur lesquelles nous effectuons vos achats.",
};

export default async function BoutiquesPage() {
  const [stores, settings] = await Promise.all([getStores(), getSiteSettings()]);
  return (
    <StoresClient
      initialStores={stores}
      partnerNotice={noticeText(settings.partner_stores_notice, PARTNER_STORES_NOTICE)}
    />
  );
}
