// Gol Radar - paylaşılan tipler

export type TeamStats = {
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  possession: number | null;
  xg: number | null;
  saves: number | null;
  goals: number | null;
  passes: number | null;
  passPct: number | null;
  yellowCards: number | null;
  offsides: number | null;
};

export type MatchStatsPair = {
  home: TeamStats;
  away: TeamStats;
  source: "scoreboard" | "summary";
  updatedAt: string;
};

export type GoalEvent = {
  minute: number;
  scorer: string | null;
  team: "home" | "away";
  kind: string;
};

export type MatchStatus = "scheduled" | "live" | "halftime" | "finished";

export type NormalizedMatch = {
  id: string;
  espnEventId: string;
  leagueCode: string;
  homeTeam: string;
  awayTeam: string;
  homeAbbr: string;
  awayAbbr: string;
  homeId: string;
  awayId: string;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  period: number | null;
  minute: number | null;
  displayClock: string | null;
  startTime: Date;
  venue: string | null;
  stats: MatchStatsPair | null;
  goals: GoalEvent[];
};

export type StandingEntry = {
  teamId: string;
  name: string;
  abbr: string;
  games: number;
  gf: number;
  ga: number;
  points: number;
  rank: number | null;
};

export type SignalTarget =
  | { type: "over"; line: number }
  | { type: "btts" }
  | { type: "goal" };

export type ComputedSignal = {
  kind: "pre" | "live";
  label: string;
  target: SignalTarget;
  strength: number; // 0-100
  probability: number | null;
  reasons: string[];
  dataComplete: boolean;
  signalMinute: number | null;
};

export type TickResult = {
  skipped?: boolean;
  reason?: string;
  startedAt: string;
  finishedAt?: string;
  providerOk: boolean;
  leaguesOk: number;
  matchesSeen: number;
  matchesStored: number;
  liveMatches: number;
  goalsStored: number;
  signalsCreated: number;
  signalsUpdated: number;
  signalsEvaluated: number;
  notificationsSent: number;
  errors: string[];
};
