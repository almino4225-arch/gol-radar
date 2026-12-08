import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, signals } from "@/db/schema";
import { getThresholds } from "@/lib/settings";
import { runTick } from "@/lib/sync";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// iPhone Kestirmeler (Shortcuts) otomasyonu için hafif uç nokta:
// - Önce tick çalışır (veri taze olur; hız sınırı içeride var).
// - Aktif, henüz bildirilmemiş ve eşik üzerindeki canlı sinyalleri döner.
// - Dönen sinyaller "notified" işaretlenir -> her sinyal TEK KEZ bildirim üretir
//   (ister web push ister kestirme olsun).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const dry = url.searchParams.get("dry") === "1";
  const { notifyThreshold } = await getThresholds();
  const minParam = parseInt(url.searchParams.get("min") ?? "", 10);
  const min = Number.isFinite(minParam) ? minParam : notifyThreshold;

  // Veriyi taze tut (rate-limit dolayısıyla bazen atlanabilir — sorun değil)
  try {
    await runTick();
  } catch {
    // yoksay
  }

  const rows = await db
    .select({
      sig: signals,
      match: matches,
    })
    .from(signals)
    .innerJoin(matches, eq(matches.id, signals.matchId))
    .where(
      and(
        eq(signals.kind, "live"),
        eq(signals.status, "active"),
        eq(signals.notified, false),
        gte(signals.strength, min),
      ),
    )
    .orderBy(desc(signals.createdAt))
    .limit(25);

  const alerts = rows.map((r) => {
    const s = r.sig;
    const m = r.match;
    const isLive = s.kind === "live";
    const title = isLive ? `🔴 CANLI Gol Sinyali — %${s.strength}` : `⚽ Gol Sinyali — %${s.strength}`;
    const score = `${m.homeAbbr ?? m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayAbbr ?? m.awayTeam}`;
    const body = `${score}${s.signalMinute != null ? ` • ${s.signalMinute}'` : ""} • ${s.label}`;
    return {
      id: s.id,
      kind: s.kind,
      strength: s.strength,
      label: s.label,
      title,
      body,
      matchId: m.id,
      url: `/match/${encodeURIComponent(m.id)}`,
      createdAt: s.createdAt,
    };
  });

  // Bu sinyalleri "bildirim gitti" diye işaretle (dry=1 test çağrısında işaretleme yapılmaz)
  if (!dry && alerts.length > 0) {
    const ids = alerts.map((a) => a.id);
    await db
      .update(signals)
      .set({ notified: true, updatedAt: new Date() })
      .where(inArray(signals.id, ids));
  }

  const totalActive = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(signals)
    .where(and(eq(signals.status, "active"), gte(signals.strength, min)));

  return Response.json({
    ok: true,
    dry,
    min,
    count: alerts.length,
    activeStrong: totalActive[0]?.count ?? 0,
    alerts,
  });
}
