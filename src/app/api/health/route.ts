import { db } from "@/db";
import { getSetting } from "@/lib/settings";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    const tickMetaRaw = await getSetting("tick_meta");
    let provider: Record<string, unknown> | null = null;
    try {
      provider = tickMetaRaw ? JSON.parse(tickMetaRaw) : null;
    } catch {
      provider = null;
    }
    return Response.json({
      ok: true,
      db: true,
      provider: "ESPN public API (site.api.espn.com)",
      lastSync: provider?.at ?? null,
      providerOk: provider?.providerOk ?? null,
    });
  } catch {
    return Response.json({ ok: false, db: false }, { status: 500 });
  }
}
