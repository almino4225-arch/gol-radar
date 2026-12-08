import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SubscribeBody = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
  userAgent?: string;
};

export async function POST(req: Request) {
  let body: SubscribeBody;
  try {
    body = (await req.json()) as SubscribeBody;
  } catch {
    return Response.json({ ok: false, error: "Geçersiz gövde" }, { status: 400 });
  }
  if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return Response.json({ ok: false, error: "endpoint ve keys gerekli" }, { status: 400 });
  }
  await db
    .insert(pushSubscriptions)
    .values({
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      userAgent: body.userAgent ?? null,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh: body.keys.p256dh, auth: body.keys.auth, lastUsedAt: new Date() },
    });
  const count = await db.select().from(pushSubscriptions);
  return Response.json({ ok: true, subscribers: count.length });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const endpoint = url.searchParams.get("endpoint");
  if (endpoint) {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  }
  return Response.json({ ok: true });
}
