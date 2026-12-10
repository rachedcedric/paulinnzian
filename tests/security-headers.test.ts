import assert from "node:assert/strict";
import test from "node:test";
import nextConfig from "../next.config";

async function cspDirective(name: string) {
  const rules = (await nextConfig.headers?.()) ?? [];
  const csp = rules.flatMap((rule) => rule.headers).find((header) => header.key === "Content-Security-Policy")?.value ?? "";
  return csp.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? "";
}

// Hosts gtag.js used for an AW- ID and a G- ID in a real browser (console, 2026-12-10).
test("la CSP laisse passer les conversions Google Ads et Google Analytics", async () => {
  const script = await cspDirective("script-src");
  const connect = await cspDirective("connect-src");
  assert.match(script, /https:\/\/googleads\.g\.doubleclick\.net/);
  for (const host of ["https://www.google.com", "https://www.googleadservices.com", "https://ad.doubleclick.net", "https://googleads.g.doubleclick.net", "https://*.google-analytics.com"]) {
    assert.ok(connect.split(" ").includes(host), `connect-src sans ${host}`);
  }
});
