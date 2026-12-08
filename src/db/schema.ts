import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { MatchStatsPair, SignalTarget } from "@/lib/types";

// Anahtar-değer ayar deposu (VAPID anahtarları, tick meta, lig fikstürü önbelleği vb.)
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const leagues = pgTable("leagues", {
  code: text("code").primaryKey(), // ESPN lig kodu örn. "eng.1"
  name: text("name").notNull(),
  country: text("country").notNull(),
  region: text("region").notNull(),
  active: boolean("active").default(true).notNull(),
});

export const matches = pgTable(
  "matches",
  {
    id: text("id").primaryKey(), // "{leagueCode}:{espnEventId}"
    espnEventId: text("espn_event_id").notNull(),
    leagueCode: text("league_code")
      .notNull()
      .references(() => leagues.code),
    homeTeam: text("home_team").notNull(),
    awayTeam: text("away_team").notNull(),
    homeAbbr: text("home_abbr"),
    awayAbbr: text("away_abbr"),
    homeId: text("home_id"),
    awayId: text("away_id"),
    homeScore: integer("home_score").default(0).notNull(),
    awayScore: integer("away_score").default(0).notNull(),
    status: text("status").notNull(), // scheduled | live | halftime | finished
    period: integer("period"),
    minute: integer("minute"),
    displayClock: text("display_clock"),
    startTime: timestamp("start_time", { withTimezone: true }),
    venue: text("venue"),
    stats: jsonb("stats").$type<MatchStatsPair | null>(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("matches_league_idx").on(t.leagueCode),
    index("matches_status_idx").on(t.status),
    index("matches_start_idx").on(t.startTime),
  ],
);

// Gerçekleşen goller (canlı veri sağlayıcısından gelen resmi gol kayıtları)
export const goals = pgTable(
  "goals",
  {
    id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    minute: integer("minute").notNull(),
    scorer: text("scorer"),
    team: text("team").notNull(), // home | away
    kind: text("kind"), // Gol | Penaltı | Kendi kalesine
    at: timestamp("at", { withTimezone: true }),
  },
  (t) => [
    index("goals_match_idx").on(t.matchId),
    uniqueIndex("goals_uq").on(t.matchId, t.minute, t.scorer),
  ],
);

// Üretilen gol sinyalleri (maç öncesi + canlı) ve doğrulama sonucu
export const signals = pgTable(
  "signals",
  {
    id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // pre | live
    label: text("label").notNull(),
    target: jsonb("target").$type<SignalTarget | null>(),
    strength: integer("strength").notNull(), // 0-100
    probability: real("probability"),
    reasons: jsonb("reasons").$type<string[]>().default([]),
    dataComplete: boolean("data_complete").default(true).notNull(),
    signalMinute: integer("signal_minute"),
    scoreAtSignal: jsonb("score_at_signal").$type<{ h: number; a: number } | null>(),
    status: text("status").notNull().default("active"), // active | confirmed | failed
    outcome: text("outcome"),
    notified: boolean("notified").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
  },
  (t) => [
    index("signals_match_idx").on(t.matchId),
    index("signals_status_idx").on(t.status),
    uniqueIndex("signals_match_kind_uq").on(t.matchId, t.kind),
  ],
);

// Web Push abonelikleri (iPhone Safari -> Ana Ekrana Ekle sonrası çalışır)
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
});

export type SettingsTable = typeof settings.$inferSelect;
export type LeagueRow = typeof leagues.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
export type GoalRow = typeof goals.$inferSelect;
export type SignalRow = typeof signals.$inferSelect;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
