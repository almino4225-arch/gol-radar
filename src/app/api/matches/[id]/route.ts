import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { goals, leagues, matches, signals } from "@/db/schema";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const matchId = decodeURIComponent(id);

  const row = await db
    .select({ match: matches, leagueName: leagues.name, leagueCountry: leagues.country })
    .from(matches)
    .leftJoin(leagues, eq(leagues.code, matches.leagueCode))
    .where(eq(matches.id, matchId))
    .limit(1);

  if (row.length === 0) {
    return Response.json({ error: "Maç bulunamadı" }, { status: 404 });
  }

  const sigs = await db
    .select()
    .from(signals)
    .where(eq(signals.matchId, matchId))
    .orderBy(desc(signals.createdAt));
  const goalList = await db
    .select()
    .from(goals)
    .where(eq(goals.matchId, matchId))
    .orderBy(goals.minute);

  return Response.json({
    ...row[0].match,
    leagueName: row[0].leagueName ?? row[0].match.leagueCode,
    leagueCountry: row[0].leagueCountry ?? "",
    signals: sigs,
    goals: goalList,
  });
}
