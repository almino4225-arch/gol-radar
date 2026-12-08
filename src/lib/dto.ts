// İstemci (client) tarafı için düz DTO tipleri
export type SignalSummary = {
  id: number;
  kind: string;
  label: string;
  strength: number;
  status: string;
  reasons: string[] | null;
  notified: boolean;
  createdAt: string;
};

export type MatchItem = {
  id: string;
  espnEventId: string;
  leagueCode: string;
  homeTeam: string;
  awayTeam: string;
  homeAbbr: string | null;
  awayAbbr: string | null;
  homeScore: number;
  awayScore: number;
  status: string;
  period: number | null;
  minute: number | null;
  displayClock: string | null;
  startTime: string | null;
  venue: string | null;
  stats: unknown;
  lastSyncedAt: string;
  leagueName: string;
  leagueCountry: string;
  leagueRegion: string;
  signal: SignalSummary | null;
};

export type TickMeta = {
  at: string;
  providerOk: boolean;
  leaguesOk: number;
  matches: number;
  live: number;
  errors?: string[];
};

export type SettingsInfo = {
  notifyThreshold: number;
  signalMin: number;
  lastTickAt: string | null;
  tickMeta: TickMeta | null;
};

export type SignalItem = {
  id: number;
  matchId: string;
  kind: string;
  label: string;
  target: unknown;
  strength: number;
  probability: number | null;
  reasons: string[] | null;
  dataComplete: boolean;
  signalMinute: number | null;
  scoreAtSignal: { h: number; a: number } | null;
  status: string;
  outcome: string | null;
  notified: boolean;
  createdAt: string;
  updatedAt: string;
  evaluatedAt: string | null;
  match: {
    id: string;
    homeTeam: string;
    awayTeam: string;
    homeAbbr: string | null;
    awayAbbr: string | null;
    homeScore: number;
    awayScore: number;
    status: string;
    leagueCode: string;
    startTime: string | null;
  } | null;
};

export type SignalsResponse = {
  items: SignalItem[];
  stats: {
    total: number;
    active: number;
    confirmed: number;
    failed: number;
    evaluated: number;
    successRate: number | null;
    notified: number;
  };
};

export type MatchCounts = {
  all: number;
  live: number;
  scheduled: number;
  finished: number;
  strongSignals: number;
  successRate: number | null;
  evaluated: number;
};

export type LeagueOption = {
  code: string;
  name: string;
  country: string;
};

export type MatchesResponse = {
  items: MatchItem[];
  count: number;
  counts: MatchCounts;
  allLeagues: LeagueOption[];
  nextMatch: {
    id: string;
    homeTeam: string;
    awayTeam: string;
    leagueName: string;
    startTime: string | null;
  } | null;
};

export type MatchDetailDto = MatchItem & {
  signals: SignalItem[];
  goals: { id: number; minute: number; scorer: string | null; team: string; kind: string | null }[];
};
