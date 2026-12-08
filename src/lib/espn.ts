import { LEAGUES } from "@/lib/leagues";
import type {
  GoalEvent,
  MatchStatsPair,
  MatchStatus,
  NormalizedMatch,
  StandingEntry,
  TeamStats,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// ESPN halka açık API istemcisi (API anahtarı gerektirmez, gerçek canlı veri)
// ---------------------------------------------------------------------------

const API = "https://site.api.espn.com/apis/site/v2/sports/soccer";

type CacheEntry = { exp: number; data: unknown };
const memoryCache = new Map<string, CacheEntry>();

export async function cachedFetchJson<T>(url: string, ttlSeconds: number): Promise<T> {
  const now = Date.now();
  const hit = memoryCache.get(url);
  if (hit && hit.exp > now) return hit.data as T;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "gol-radar/1.0", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`ESPN ${res.status} for ${url}`);
    const data = (await res.json()) as T;
    memoryCache.set(url, { exp: now + ttlSeconds * 1000, data });
    if (memoryCache.size > 500) {
      for (const [k, v] of memoryCache) {
        if (v.exp <= now) memoryCache.delete(k);
      }
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export function yyyymmddUTC(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

export function todayDatesUTC(): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < 3; i++) {
    out.push(yyyymmddUTC(new Date(now.getTime() + i * 86_400_000)));
  }
  return out;
}

type RawEvent = Record<string, any>;
type RawScoreboard = { events?: RawEvent[] };

export async function espnScoreboard(leagueCode: string, date: string, ttl: number): Promise<RawEvent[]> {
  const data = await cachedFetchJson<RawScoreboard>(
    `${API}/${leagueCode}/scoreboard?dates=${date}&limit=400`,
    ttl,
  );
  return data.events ?? [];
}

export async function espnSummary(leagueCode: string, eventId: string, ttl: number): Promise<Record<string, any> | null> {
  try {
    return await cachedFetchJson<Record<string, any>>(
      `${API}/${leagueCode}/summary?event=${eventId}`,
      ttl,
    );
  } catch {
    return null;
  }
}

export async function espnStandings(leagueCode: string, ttl: number): Promise<StandingEntry[]> {
  const raw = await cachedFetchJson<Record<string, any>>(
    `https://site.web.api.espn.com/apis/v2/sports/soccer/${leagueCode}/standings`,
    ttl,
  );
  const children = raw?.children ?? [];
  for (const child of children) {
    const entries = child?.standings?.entries;
    if (Array.isArray(entries) && entries.length > 0) return parseStandings(entries);
  }
  if (Array.isArray(raw?.standings?.entries)) return parseStandings(raw.standings.entries);
  return [];
}

function statNum(stats: { name: string; value: unknown; displayValue?: string }[], name: string): number | null {
  const s = stats.find((x) => x.name === name);
  if (!s) return null;
  const n = typeof s.value === "number" ? s.value : parseFloat(String(s.displayValue ?? s.value));
  return Number.isFinite(n) ? n : null;
}

function parseStandings(entries: Record<string, any>[]): StandingEntry[] {
  const out: StandingEntry[] = [];
  for (const e of entries) {
    const stats = (e.stats ?? []) as { name: string; value: unknown; displayValue?: string }[];
    const games = statNum(stats, "gamesPlayed");
    // Futbolda ESPN "pointsFor/pointsAgainst" alanları golleri taşır; goalsFor varsa onu tercih et.
    const gf = statNum(stats, "goalsFor") ?? statNum(stats, "pointsFor");
    const ga = statNum(stats, "goalsAgainst") ?? statNum(stats, "pointsAgainst");
    if (games == null || gf == null || ga == null) continue;
    out.push({
      teamId: String(e.team?.id ?? ""),
      name: String(e.team?.displayName ?? e.team?.abbreviation ?? "?"),
      abbr: String(e.team?.abbreviation ?? ""),
      games,
      gf,
      ga,
      points: statNum(stats, "points") ?? 0,
      rank: statNum(stats, "rank"),
    });
  }
  return out;
}

function parseCompetitorStats(stats: Record<string, any>[] | undefined): Partial<TeamStats> {
  const out: Partial<TeamStats> = {};
  if (!Array.isArray(stats)) return out;
  const map = new Map<string, string>();
  for (const s of stats) {
    if (s?.name && !map.has(s.name)) map.set(s.name, String(s.displayValue ?? s.value ?? ""));
  }
  const num = (key: string): number | null => {
    const raw = map.get(key);
    if (raw == null) return null;
    const n = parseFloat(raw.replace("%", "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  out.shots = num("totalShots");
  out.shotsOnTarget = num("shotsOnTarget");
  out.corners = num("wonCorners");
  out.fouls = num("foulsCommitted");
  out.possession = num("possessionPct");
  out.goals = num("totalGoals");
  // Summary (v2) ek alanları:
  out.xg = num("expectedGoals");
  out.saves = num("saves");
  out.passes = num("totalPasses");
  out.passPct = num("passPct");
  out.yellowCards = num("yellowCards");
  out.offsides = num("offsides");
  return out;
}

function emptyStats(): TeamStats {
  return {
    shots: null,
    shotsOnTarget: null,
    corners: null,
    fouls: null,
    possession: null,
    xg: null,
    saves: null,
    goals: null,
    passes: null,
    passPct: null,
    yellowCards: null,
    offsides: null,
  };
}

function parseMinute(ev: RawEvent): { minute: number | null; period: number | null; displayClock: string | null } {
  const st = ev?.status ?? {};
  const period = typeof st.period === "number" ? st.period : null;
  const displayClock = typeof st.displayClock === "string" ? st.displayClock : null;
  if (st.type?.state !== "in" || period == null) return { minute: null, period, displayClock };
  let minute: number | null = null;
  if (displayClock) {
    const m = displayClock.match(/(\d+):(\d+)/);
    if (m) minute = (period - 1) * 45 + parseInt(m[1], 10);
    else {
      const only = parseInt(displayClock.replace(/[^0-9]/g, ""), 10);
      if (Number.isFinite(only)) minute = (period - 1) * 45 + only;
    }
  }
  if (minute == null && typeof st.clock === "number") {
    minute = (period - 1) * 45 + Math.floor(st.clock / 60);
  }
  return { minute, period, displayClock };
}

function parseStatus(ev: RawEvent): MatchStatus {
  const t = ev?.status?.type ?? {};
  if (t.state === "pre") return "scheduled";
  if (t.state === "post") return "finished";
  if (t.state === "in") {
    const name = String(t.name ?? "");
    if (name.includes("HALFTIME") || t.id === "3") return "halftime";
    return "live";
  }
  return "scheduled";
}

function parseGoals(comp: Record<string, any>, homeId: string): GoalEvent[] {
  const details = comp?.details;
  if (!Array.isArray(details)) return [];
  const out: GoalEvent[] = [];
  for (const d of details) {
    const typeText = String(d?.type?.text ?? "");
    const typeId = String(d?.type?.id ?? "");
    if (typeId !== "70" && typeText !== "Goal") continue;
    const clockVal = Number(d?.clock?.value ?? 0);
    const minute = Math.floor(clockVal / 60) + 1;
    const teamId = String(d?.team?.id ?? "");
    const scorer = d?.athletesInvolved?.[0]?.displayName ?? d?.athletes?.[0]?.displayName ?? null;
    const kind = d?.ownGoal ? "Kendi kalesine" : d?.penaltyKick ? "Penaltı" : "Gol";
    out.push({ minute, scorer, team: teamId === homeId ? "home" : "away", kind });
  }
  return out;
}

export function normalizeEvent(leagueCode: string, ev: RawEvent): NormalizedMatch | null {
  const comp = ev?.competitions?.[0];
  const comps = comp?.competitors;
  if (!Array.isArray(comps) || comps.length < 2) return null;
  const home = comps.find((c: any) => c.homeAway === "home") ?? comps[0];
  const away = comps.find((c: any) => c.homeAway === "away") ?? comps[1];
  const homeId = String(home?.team?.id ?? "");
  const awayId = String(away?.team?.id ?? "");
  const espnEventId = String(ev.id);
  const { minute, period, displayClock } = parseMinute(ev);
  const hs = parseCompetitorStats(home?.statistics);
  const as = parseCompetitorStats(away?.statistics);
  const hasStats = hs.shots != null || hs.shotsOnTarget != null || as.shots != null;
  const stats: MatchStatsPair | null = hasStats
    ? {
        home: { ...emptyStats(), ...hs },
        away: { ...emptyStats(), ...as },
        source: "scoreboard",
        updatedAt: new Date().toISOString(),
      }
    : null;
  return {
    id: `${leagueCode}:${espnEventId}`,
    espnEventId,
    leagueCode,
    homeTeam: String(home?.team?.displayName ?? "Ev sahibi"),
    awayTeam: String(away?.team?.displayName ?? "Deplasman"),
    homeAbbr: String(home?.team?.abbreviation ?? "EV"),
    awayAbbr: String(away?.team?.abbreviation ?? "DEP"),
    homeId,
    awayId,
    homeScore: parseInt(String(home?.score ?? "0"), 10) || 0,
    awayScore: parseInt(String(away?.score ?? "0"), 10) || 0,
    status: parseStatus(ev),
    period,
    minute,
    displayClock,
    startTime: new Date(ev?.date ?? Date.now()),
    venue: comp?.venue?.fullName ?? ev?.venue?.fullName ?? null,
    stats,
    goals: parseGoals(comp, homeId),
  };
}

// Summary'den xG ve ek istatistikleri mevcut istatistiklere ekle
export function mergeSummaryStats(
  stats: MatchStatsPair,
  summary: Record<string, any>,
  homeId: string,
  awayId: string,
): { stats: MatchStatsPair; goals: GoalEvent[] } {
  const teams = summary?.boxscore?.teams;
  let merged = stats;
  if (Array.isArray(teams)) {
    const pick = (teamId: string) => teams.find((t: any) => String(t?.team?.id) === teamId);
    const h = pick(homeId);
    const a = pick(awayId);
    const hs = parseCompetitorStats(h?.statistics);
    const as = parseCompetitorStats(a?.statistics);
    const prefer = (cur: number | null | undefined, next: number | null | undefined) =>
      next ?? cur ?? null;
    merged = {
      home: {
        ...stats.home,
        xg: prefer(stats.home.xg, hs.xg),
        saves: prefer(stats.home.saves, hs.saves),
        passes: prefer(stats.home.passes, hs.passes),
        passPct: prefer(stats.home.passPct, hs.passPct),
        yellowCards: prefer(stats.home.yellowCards, hs.yellowCards),
        offsides: prefer(stats.home.offsides, hs.offsides),
        shots: prefer(stats.home.shots, hs.shots),
        shotsOnTarget: prefer(stats.home.shotsOnTarget, hs.shotsOnTarget),
        corners: prefer(stats.home.corners, hs.corners),
        fouls: prefer(stats.home.fouls, hs.fouls),
        possession: prefer(stats.home.possession, hs.possession),
        goals: prefer(stats.home.goals, hs.goals),
      },
      away: {
        ...stats.away,
        xg: prefer(stats.away.xg, as.xg),
        saves: prefer(stats.away.saves, as.saves),
        passes: prefer(stats.away.passes, as.passes),
        passPct: prefer(stats.away.passPct, as.passPct),
        yellowCards: prefer(stats.away.yellowCards, as.yellowCards),
        offsides: prefer(stats.away.offsides, as.offsides),
        shots: prefer(stats.away.shots, as.shots),
        shotsOnTarget: prefer(stats.away.shotsOnTarget, as.shotsOnTarget),
        corners: prefer(stats.away.corners, as.corners),
        fouls: prefer(stats.away.fouls, as.fouls),
        possession: prefer(stats.away.possession, as.possession),
        goals: prefer(stats.away.goals, as.goals),
      },
      source: "summary",
      updatedAt: new Date().toISOString(),
    };
  }
  const comp = summary?.header?.competitions?.[0];
  const goals = comp ? parseGoals(comp, homeId) : [];
  return { stats: merged, goals };
}

export function leagueMeta(code: string) {
  return LEAGUES.find((l) => l.code === code);
}

export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}
