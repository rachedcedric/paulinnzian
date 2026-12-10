"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin-guard";
import { getCachedSiteSettings, invalidateSiteSettingsCache } from "@/lib/site-settings";
import { getRequestFingerprint } from "@/lib/rate-limit";
import { MARKETING_SETTING_KEYS, SITE_URL } from "@/lib/marketing";
import { getMarketingServerConfig, SECRET_KEYS, sendConversion, type SecretKey } from "@/lib/marketing-send";
import { marketingSettingsSchema } from "@/lib/validations";

export interface MarketingEventRow {
  id: string;
  platform: string;
  action: string;
  origin: string;
  status: string;
  httpStatus: number | null;
  error: string | null;
  orderRef: string | null;
  createdAt: Date;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** A token is never sent back to the browser: only its last 4 characters, to tell which one is stored. */
function masked(value: string | undefined) {
  return value ? `••••${value.slice(-4)}` : null;
}

export async function adminGetMarketing() {
  await requireSuperAdmin();
  const [settings, secrets, log, grouped] = await Promise.all([
    getCachedSiteSettings(),
    prisma.integrationSecret.findMany(),
    prisma.marketingEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.marketingEvent.groupBy({
      by: ["platform", "status"],
      where: { createdAt: { gte: new Date(Date.now() - WEEK_MS) } },
      _count: { _all: true },
    }),
  ]);
  const secretValue = (key: SecretKey) => secrets.find((secret) => secret.key === key)?.value;
  return {
    settings: Object.fromEntries(MARKETING_SETTING_KEYS.map((key) => [key, settings[key] ?? ""])) as Record<string, string>,
    secrets: {
      meta_capi_token: masked(secretValue("meta_capi_token")),
      tiktok_events_token: masked(secretValue("tiktok_events_token")),
    },
    log: log satisfies MarketingEventRow[],
    summary: grouped.map((row) => ({ platform: row.platform, status: row.status, count: row._count._all })),
  };
}

export async function updateMarketingSettings(data: unknown): Promise<{ success: boolean; error?: string }> {
  await requireSuperAdmin();
  const parsed = marketingSettingsSchema.safeParse(data);
  if (!parsed.success) return { success: false, error: "Réglages invalides : vérifiez les champs signalés." };

  const writes = Object.entries(parsed.data).flatMap(([key, value]) =>
    value === undefined ? [] : [prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } })],
  );
  await prisma.$transaction(writes);
  // The pixels and their IDs are rendered by the root layout on every public page.
  invalidateSiteSettingsCache();
  revalidatePath("/", "layout");
  return { success: true };
}

export async function setMarketingSecret(key: unknown, value: unknown): Promise<{ success: boolean; error?: string }> {
  await requireSuperAdmin();
  const parsedKey = z.enum(SECRET_KEYS).safeParse(key);
  const parsedValue = z.string().trim().max(1_000).safeParse(value);
  if (!parsedKey.success || !parsedValue.success) return { success: false, error: "Jeton invalide." };

  const secretKey = parsedKey.data;
  const token = parsedValue.data;
  if (token === "") {
    await prisma.integrationSecret.deleteMany({ where: { key: secretKey } });
  } else {
    await prisma.integrationSecret.upsert({ where: { key: secretKey }, update: { value: token }, create: { key: secretKey, value: token } });
  }
  revalidatePath("/admin/marketing");
  return { success: true };
}

export async function sendMarketingTest(platform: unknown): Promise<{ success: boolean; message: string }> {
  await requireSuperAdmin();
  const parsed = z.enum(["meta", "tiktok"]).safeParse(platform);
  if (!parsed.success) return { success: false, message: "Plateforme inconnue." };

  const config = await getMarketingServerConfig();
  if (!config[parsed.data]?.testCode) {
    return { success: false, message: "Renseignez l'ID, le jeton et le code de test avant l'essai." };
  }

  const ip = await getRequestFingerprint();
  const userAgent = (await headers()).get("user-agent") ?? undefined;
  const [result] = await sendConversion(
    {
      action: "test",
      eventId: `test-${randomUUID()}`,
      eventTime: Math.floor(Date.now() / 1000),
      url: SITE_URL,
      user: { ip: ip === "unknown" ? undefined : ip, userAgent },
    },
    "test",
    { only: parsed.data },
  );
  revalidatePath("/admin/marketing");
  if (result?.status === "sent") {
    return { success: true, message: "Reçu. Ouvrez « Tester les événements » dans le gestionnaire pour le voir." };
  }
  return { success: false, message: result?.error ?? "Pas de réponse de la plateforme." };
}
