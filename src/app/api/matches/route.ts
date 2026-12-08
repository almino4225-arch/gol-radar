import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { leagues, matches, signals } from "@/db/schema";
import { getThresholds } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status"); // live | scheduled | finished | all
  const league = url.searchParams.get("league"); // lig kodu

  const conds = [];
  if (status && status !== "all") {
    if (status === "live") conds.push(inArray(matches.status, ["live", "halftime"]));
    else conds.push(eq(matches.status, status));
  }
  if (league && league !== "all") conds.push(eq(matches.leagueCode, league));

  const [{ notifyThreshold }, rows, statusAgg, leagueRows, sigAgg, nextRows] = await Promise.all([
    getThresholds(),
    db
      .select({
        match: matches,
        leagueName: leagues.name,
        leagueCountry: leagues.country,
        leagueRegion: leagues.region,
      })
      .from(matches)
      .leftJoin(leagues, eq(leagues.code, matches.leagueCode))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(status === "scheduled" ? asc(matches.startTime) : desc(matches.startTime))
      .limit(400),
    db
      .select({
        status: matches.status,
        count: sql<number>`count(*)::int`,
      })
      .from(matches)
      .groupBy(matches.status),
    db
      .selectDistinct({
        code: matches.leagueCode,
        name: leagues.name,
        country: leagues.country,
      })
      .from(matches)
      .leftJoin(leagues, eq(leagues.code, matches.leagueCode)),
    db
      .select({
        status: signals.status,
        count: sql<number>`count(*)::int`,
      })
      .from(signals)
      .where(eq(signals.kind, "live"))
      .groupBy(signals.status),
    db
      .select({
        id: matches.id,
        homeTeam: matches.homeTeam,
        awayTeam: matches.awayTeam,
        startTime: matches.startTime,
        leagueName: leagues.name,
        leagueCode: matches.leagueCode,
      })
      .from(matches)
      .leftJoin(leagues, eq(leagues.code, matches.leagueCode))
      .where(and(eq(matches.status, "scheduled"), gte(matches.startTime, new Date(Date.now() - 15 * 60_000))))
      .orderBy(asc(matches.startTime))
      .limit(1),
  ]);

  const strongCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(signals)
    .where(and(eq(signals.kind, "live"), eq(signals.status, "active"), gte(signals.strength, notifyThreshold)));

  const ids = rows.map((r) => r.match.id);
  const sigs =
    ids.length > 0
      ? await db
          .select()
          .from(signals)
          .where(and(inArray(signals.matchId, ids), eq(signals.kind, "live")))
      : [];

  const byMatch = new Map<string, (typeof sigs)[number][]>();
  for (const s of sigs) {
    const arr = byMatch.get(s.matchId) ?? [];
    arr.push(s);
    byMatch.set(s.matchId, arr);
  }

  const items = rows.map((r) => {
    const list = byMatch.get(r.match.id) ?? [];
    const best = list.sort((a, b) => b.strength - a.strength)[0] ?? null;
    return {
      ...r.match,
      leagueName: r.leagueName ?? r.match.leagueCode,
      leagueCountry: r.leagueCountry ?? "",
      leagueRegion: r.leagueRegion ?? "",
      signal: best
        ? {
            id: best.id,
            kind: best.kind,
            label: best.label,
            strength: best.strength,
            status: best.status,
            reasons: best.reasons,
            notified: best.notified,
            createdAt: best.createdAt,
          }
        : null,
    };
  });

  // Akıllı sıralama: canlılar en üstte (sinyal gücü yüksek önce), sonra yaklaşanlar (en yakın), sonra bitenler (en yeni)
  const rankStatus = (st: string) => (st === "live" || st === "halftime" ? 0 : st === "scheduled" ? 1 : 2);
  items.sort((a, b) => {
    const ra = rankStatus(a.status);
    const rb = rankStatus(b.status);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return (b.signal?.strength ?? -1) - (a.signal?.strength ?? -1);
    const ta = a.startTime ? new Date(a.startTime).getTime() : 0;
    const tb = b.startTime ? new Date(b.startTime).getTime() : 0;
    return ra === 1 ? ta - tb : tb - ta;
  });

  const liveCount =
    (statusAgg.find((x) => x.status === "live")?.count ?? 0) +
    (statusAgg.find((x) => x.status === "halftime")?.count ?? 0);
  const scheduledCount = statusAgg.find((x) => x.status === "scheduled")?.count ?? 0;
  const finishedCount = statusAgg.find((x) => x.status === "finished")?.count ?? 0;
  const confirmed = sigAgg.find((x) => x.status === "confirmed")?.count ?? 0;
  const failed = sigAgg.find((x) => x.status === "failed")?.count ?? 0;
  const evaluated = confirmed + failed;
  const successRate = evaluated > 0 ? Math.round((confirmed / evaluated) * 1000) / 10 : null;

  const allLeagues = leagueRows
    .map((l) => ({
      code: l.code,
      name: l.name ?? l.code,
      country: l.country ?? "",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));

  const nm = nextRows[0] ?? null;

  return Response.json({
    items,
    count: items.length,
    counts: {
      all: liveCount + scheduledCount + finishedCount,
      live: liveCount,
      scheduled: scheduledCount,
      finished: finishedCount,
      strongSignals: strongCountRows[0]?.count ?? 0,
      successRate,
      evaluated,
    },
    allLeagues,
    nextMatch: nm
      ? {
          id: nm.id,
          homeTeam: nm.homeTeam,
          awayTeam: nm.awayTeam,
          leagueName: nm.leagueName ?? nm.leagueCode,
          startTime: nm.startTime,
        }
      : null,
  });
}
