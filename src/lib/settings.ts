import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.query.settings.findFirst({ where: eq(settings.key, key) });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export async function getSettingNumber(key: string, fallback: number): Promise<number> {
  const v = await getSetting(key);
  if (v == null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export const DEFAULTS = {
  notifyThreshold: 80, // yalnızca bu güç ve üzeri sinyallerde bildirim
  signalMin: 55, // bu gücün altındaki sinyaller hiç kaydedilmez
  tickMinIntervalMs: 45_000,
};

export async function getThresholds(): Promise<{ notifyThreshold: number; signalMin: number }> {
  const [notifyThreshold, signalMin] = await Promise.all([
    getSettingNumber("notify_threshold", DEFAULTS.notifyThreshold),
    getSettingNumber("signal_min", DEFAULTS.signalMin),
  ]);
  return { notifyThreshold, signalMin };
}
