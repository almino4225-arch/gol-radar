import * as webpush from "web-push";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSetting, setSetting } from "@/lib/settings";

// VAPID anahtarları ilk kullanımda üretilir ve veritabanında saklanır.
export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  let pub = await getSetting("vapid_public");
  let priv = await getSetting("vapid_private");
  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey;
    priv = keys.privateKey;
    await setSetting("vapid_public", pub);
    await setSetting("vapid_private", priv);
  }
  webpush.setVapidDetails("mailto:golradar@example.com", pub, priv);
  return { publicKey: pub, privateKey: priv };
}

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

export async function sendPushToAll(payload: PushPayload): Promise<{ sent: number; failed: number }> {
  const subs = await db.select().from(pushSubscriptions);
  if (subs.length === 0) return { sent: 0, failed: 0 };
  const { publicKey, privateKey } = await getVapidKeys();
  webpush.setVapidDetails("mailto:golradar@example.com", publicKey, privateKey);
  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async (s) => {
      const subscription = {
        endpoint: s.endpoint,
        keys: { p256dh: s.p256dh, auth: s.auth },
      };
      try {
        await webpush.sendNotification(subscription, JSON.stringify(payload));
        sent++;
        await db
          .update(pushSubscriptions)
          .set({ lastUsedAt: new Date() })
          .where(eq(pushSubscriptions.id, s.id));
      } catch (err: any) {
        failed++;
        const status = err?.statusCode;
        if (status === 404 || status === 410) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
        }
      }
    }),
  );
  return { sent, failed };
}
