import { computeLiveSignal, validateLiveStats } from "@/lib/signals";
import type { MatchStatsPair, NormalizedMatch } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function baseMatch(): Omit<NormalizedMatch, "stats"> {
  return {
    id: "test:1",
    espnEventId: "1",
    leagueCode: "test",
    homeTeam: "Ev Sahibi",
    awayTeam: "Deplasman",
    homeAbbr: "EV",
    awayAbbr: "DEP",
    homeId: "h1",
    awayId: "a1",
    homeScore: 0,
    awayScore: 0,
    status: "live",
    period: 2,
    minute: 67,
    displayClock: "22:10",
    startTime: new Date(),
    venue: null,
    goals: [],
  };
}

const fullStats: MatchStatsPair = {
  home: { shots: 14, shotsOnTarget: 7, corners: 6, fouls: 8, possession: 61, xg: 2.1, saves: 1, goals: 0, passes: 480, passPct: 88, yellowCards: 1, offsides: 1 },
  away: { shots: 5, shotsOnTarget: 1, corners: 1, fouls: 10, possession: 39, xg: 0.4, saves: 5, goals: 0, passes: 300, passPct: 79, yellowCards: 2, offsides: 0 },
  source: "summary",
  updatedAt: new Date().toISOString(),
};

const missingStats: MatchStatsPair = {
  home: { shots: null, shotsOnTarget: null, corners: null, fouls: null, possession: null, xg: null, saves: null, goals: null, passes: null, passPct: null, yellowCards: null, offsides: null },
  away: { shots: null, shotsOnTarget: null, corners: null, fouls: null, possession: null, xg: null, saves: null, goals: null, passes: null, passPct: null, yellowCards: null, offsides: null },
  source: "scoreboard",
  updatedAt: new Date().toISOString(),
};

export async function GET() {
  const full = { ...baseMatch(), stats: fullStats };
  const missing = { ...baseMatch(), stats: missingStats };
  const rFull = validateLiveStats(full);
  const sFull = computeLiveSignal(full);
  const rMissing = validateLiveStats(missing);
  const sMissing = computeLiveSignal(missing);
  return Response.json({
    rule: "yalnızca canlı başlamış maçlar + tam veri ile sinyal üretilir",
    fullData: { valid: rFull.ok, signal: sFull },
    missingData: { valid: rMissing.ok, missing: rMissing.missing, signal: sMissing },
    pass: rFull.ok && sFull !== null && sFull.strength > 0 && !rMissing.ok && sMissing === null,
  });
}
