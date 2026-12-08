import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, signals } from "@/db/schema";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status"); // active | confirmed | failed | all
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "200", 10) || 200, 500);

  const conds = [];
  if (status && status !== "all") conds.push(eq(signals.status, status));

  const sigs = await db
    .select()
    .from(signals)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(desc(signals.createdAt))
    .limit(limit);

  const ids = sigs.map((s) => s.matchId);
  const mrows =
    ids.length > 0
      ? await db
          .select()
          .from(matches)
          .where(inArray(matches.id, ids))
      : [];
  const matchMap = new Map(mrows.map((m) => [m.id, m]));

  // Özet istatistikler
  const agg = await db
    .select({
      status: signals.status,
      count: sql<number>`count(*)::int`,
    })
    .from(signals)
    .groupBy(signals.status);
  const total = agg.reduce((a, b) => a + b.count, 0);
  const active = agg.find((a) => a.status === "active")?.count ?? 0;
  const confirmed = agg.find((a) => a.status === "confirmed")?.count ?? 0;
  const failed = agg.find((a) => a.status === "failed")?.count ?? 0;
  const evaluated = confirmed + failed;
  const rate = evaluated > 0 ? Math.round((confirmed / evaluated) * 1000) / 10 : null;
  const notifiedCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(signals)
    .where(eq(signals.notified, true));

  const items = sigs.map((s) => {
    const m = matchMap.get(s.matchId);
    return {
      ...s,
      match: m
        ? {
            id: m.id,
            homeTeam: m.homeTeam,
            awayTeam: m.awayTeam,
            homeAbbr: m.homeAbbr,
            awayAbbr: m.awayAbbr,
            homeScore: m.homeScore,
            awayScore: m.awayScore,
            status: m.status,
            leagueCode: m.leagueCode,
            startTime: m.startTime,
          }
        : null,
    };
  });

  return Response.json({
    items,
    stats: {
      total,
      active,
      confirmed,
      failed,
      evaluated,
      successRate: rate,
      notified: notifiedCount[0]?.count ?? 0,
    },
  });
}
