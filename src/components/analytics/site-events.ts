// First-party audience events sent to /api/stats: anonymous, no cookie, no identifier.

export type SiteEventType = "visit" | "page" | "click" | "devis" | "contact";

export interface VisitEntry {
  r: string;
  q: string;
}

// Per-tab memory of how the visit started (referrer + landing query), so later pages and clicks keep their source.
export const VISIT_ENTRY_KEY = "pn-visit-entry";
const NO_ENTRY: VisitEntry = { r: "", q: "" };

export function readVisitEntry(): VisitEntry | null {
  try {
    const raw = sessionStorage.getItem(VISIT_ENTRY_KEY);
    return raw ? (JSON.parse(raw) as VisitEntry) : null;
  } catch {
    return null;
  }
}

/** `entry` defaults to the stored one; SiteStats passes it when storage is blocked and nothing was stored. */
export function recordSiteEvent(type: SiteEventType, path: string, href?: string, entry: VisitEntry = readVisitEntry() ?? NO_ENTRY) {
  const body = JSON.stringify({ t: type, p: path.slice(0, 300), r: entry.r, q: entry.q, ...(href ? { h: href.slice(0, 1_000) } : {}) });
  if (!navigator.sendBeacon?.("/api/stats", body)) {
    fetch("/api/stats", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}
