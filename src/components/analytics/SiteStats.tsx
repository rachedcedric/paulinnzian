"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isWhatsAppChatUrl } from "@/lib/marketing";
import { trackWhatsAppClick } from "@/components/analytics/conversions";
import { readVisitEntry, recordSiteEvent, VISIT_ENTRY_KEY } from "@/components/analytics/site-events";

/** Anonymous first-party audience measurement: no cookie, no identifier, admin pages excluded. */
export function SiteStats() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let entry = readVisitEntry();
    const type = entry ? "page" : "visit";
    if (!entry) {
      entry = { r: document.referrer.slice(0, 1_000), q: window.location.search.slice(0, 1_000) };
      try {
        sessionStorage.setItem(VISIT_ENTRY_KEY, JSON.stringify(entry));
      } catch {
        // Storage blocked: every page then counts as a visit.
      }
    }
    recordSiteEvent(type, pathname, undefined, entry);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || window.location.pathname.startsWith("/admin")) return;
      let url: URL;
      try {
        url = new URL(link.href);
      } catch {
        return;
      }
      if (url.host === window.location.host || (url.protocol !== "https:" && url.protocol !== "http:")) return;
      recordSiteEvent("click", window.location.pathname, url.href);

      // Only a link that opens a conversation counts as a contact; the group and channel links do not.
      if (isWhatsAppChatUrl(url)) {
        const action = link.closest("[data-conversion='devis']") ? "devis" : "whatsapp";
        if (action === "devis") recordSiteEvent("devis", window.location.pathname);
        // No-op until the visitor accepts the marketing cookies.
        trackWhatsAppClick(action);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
