import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { goals, leagues, matches, signals } from "@/db/schema";
import {
  espnScoreboard,
  espnSummary,
  mapLimit,
  mergeSummaryStats,
  normalizeEvent,
  todayDatesUTC,
} from "@/lib/espn";
import { LEAGUES } from "@/lib/leagues";
import { computeLiveSignal, evaluateSignal } from "@/lib/signals";
import { getSettingNumber, getThresholds, setSetting, DEFAULTS } from "@/lib/settings";
import { sendPushToAll } from "@/lib/push";
import type { NormalizedMatch, TickResult } from "@/lib/types";

export async function runTick(opts?: { force?: boolean }): Promise<TickResult> {
  const result: TickResult = {
    startedAt: new Date().toISOString(),
    providerOk: false,
    leaguesOk: 0,
    matchesSeen: 0,
    matchesStored: 0,
    liveMatches: 0,
    goalsStored: 0,
    signalsCreated: 0,
    signalsUpdated: 0,
    signalsEvaluated: 0,
    notificationsSent: 0,
    errors: [],
  };

  // Hız sınırı: çok sık tick engellenir
  const lastTick = await getSettingNumber("last_tick_ms", 0);
  const now = Date.now();
  if (!opts?.force && lastTick && now - lastTick < DEFAULTS.tickMinIntervalMs) {
    result.skipped = true;
    result.reason = "rate-limit";
    result.finishedAt = new Date().toISOString();
    return result;
  }
  await setSetting("last_tick_ms", String(now));

  // 1) Ligleri kaydet
  await db
    .insert(leagues)
    .values(LEAGUES.map((l) => ({ ...l })))
    .onConflictDoUpdate({
      target: leagues.code,
      set: {
        name: sql`excluded.name`,
        country: sql`excluded.country`,
        region: sql`excluded.region`,
      },
    });

  // 2) Tüm liglerin scoreboard'larını çek (bugün 45 sn, yarın+öbür gün 3 saat önbellekli)
  const dates = todayDatesUTC();
  const allMatches: NormalizedMatch[] = [];
  const byLeague = new Map<string, NormalizedMatch[]>();
  await mapLimit(LEAGUES, 10, async (lg) => {
    const list: NormalizedMatch[] = [];
    for (let i = 0; i < dates.length; i++) {
      const ttl = i === 0 ? 45 : 3 * 3600;
      try {
        const events = await espnScoreboard(lg.code, dates[i], ttl);
        for (const ev of events) {
          const n = normalizeEvent(lg.code, ev);
          if (n) list.push(n);
        }
      } catch (e) {
        result.errors.push(`${lg.code}@${dates[i]}: ${(e as Error).message.slice(0, 80)}`);
      }
    }
    if (list.length > 0) {
      result.leaguesOk++;
      byLeague.set(lg.code, list);
      allMatches.push(...list);
    }
  });
  result.providerOk = result.leaguesOk > 0;
  result.matchesSeen = allMatches.length;

  // Tekilleştir (aynı maç birden fazla tarihte görünebilir)
  const unique = new Map<string, NormalizedMatch>();
  for (const m of allMatches) unique.set(m.id, m);
  const deduped = [...unique.values()];

  // 3) Maçları veritabanına yaz
  for (const m of deduped) {
    const setObj: Record<string, unknown> = {
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.status,
      period: m.period,
      minute: m.minute,
      displayClock: m.displayClock,
      lastSyncedAt: new Date(),
    };
    if (m.stats) setObj.stats = m.stats;
    await db
      .insert(matches)
      .values({
        id: m.id,
        espnEventId: m.espnEventId,
        leagueCode: m.leagueCode,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        homeAbbr: m.homeAbbr,
        awayAbbr: m.awayAbbr,
        homeId: m.homeId,
        awayId: m.awayId,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        status: m.status,
        period: m.period,
        minute: m.minute,
        displayClock: m.displayClock,
        startTime: m.startTime,
        venue: m.venue,
        stats: m.stats,
        lastSyncedAt: new Date(),
      })
      .onConflictDoUpdate({ target: matches.id, set: setObj });
    result.matchesStored++;

    // Golleri kaydet (tekilleştirerek)
    if (m.goals.length > 0) {
      const existing = await db
        .select({ minute: goals.minute, scorer: goals.scorer })
        .from(goals)
        .where(eq(goals.matchId, m.id));
      const have = new Set(existing.map((g) => `${g.minute}|${g.scorer ?? ""}`));
      for (const g of m.goals) {
        const key = `${g.minute}|${g.scorer ?? ""}`;
        if (have.has(key)) continue;
        await db
          .insert(goals)
          .values({ matchId: m.id, minute: g.minute, scorer: g.scorer, team: g.team, kind: g.kind })
          .onConflictDoNothing();
        result.goalsStored++;
      }
    }
  }

  // 4) Canlı maçlar için summary'den xG ve ek veri çek
  // KURAL: Yalnızca BUGÜN başlamış ve canlı devam eden maçlar için sinyal değerlendirilir (UTC + TR saati uyumlu)
  const utcDayStart = new Date();
  utcDayStart.setUTCHours(0, 0, 0, 0);
  const trOffsetMs = 3 * 3_600_000;
  const trNow = new Date(Date.now() + trOffsetMs);
  trNow.setUTCHours(0, 0, 0, 0);
  const trDayStart = new Date(trNow.getTime() - trOffsetMs);
  const dayStart = trDayStart < utcDayStart ? trDayStart : utcDayStart;
  const live = deduped.filter(
    (m) => (m.status === "live" || m.status === "halftime") && m.startTime >= dayStart,
  );
  result.liveMatches = live.length;
  for (const m of live) {
    const summary = await espnSummary(m.leagueCode, m.espnEventId, 40);
    if (!summary) continue;
    const base = m.stats ?? {
      home: { shots: null, shotsOnTarget: null, corners: null, fouls: null, possession: null, xg: null, saves: null, goals: null, passes: null, passPct: null, yellowCards: null, offsides: null },
      away: { shots: null, shotsOnTarget: null, corners: null, fouls: null, possession: null, xg: null, saves: null, goals: null, passes: null, passPct: null, yellowCards: null, offsides: null },
      source: "scoreboard" as const,
      updatedAt: new Date().toISOString(),
    };
    const merged = mergeSummaryStats(base, summary, m.homeId, m.awayId);
    await db.update(matches).set({ stats: merged.stats, lastSyncedAt: new Date() }).where(eq(matches.id, m.id));
    m.stats = merged.stats;
    // summary'deki golleri de işle
    if (merged.goals.length > 0) {
      const existing = await db
        .select({ minute: goals.minute, scorer: goals.scorer })
        .from(goals)
        .where(eq(goals.matchId, m.id));
      const have = new Set(existing.map((g) => `${g.minute}|${g.scorer ?? ""}`));
      for (const g of merged.goals) {
        const key = `${g.minute}|${g.scorer ?? ""}`;
        if (have.has(key)) continue;
        await db
          .insert(goals)
          .values({ matchId: m.id, minute: g.minute, scorer: g.scorer, team: g.team, kind: g.kind })
          .onConflictDoNothing();
        result.goalsStored++;
      }
    }
  }

  // 5) Sinyaller — YALNIZCA günün canlı (başlamış) maçları için üretilir.
  // Maç öncesi sinyaller artık üretilmiyor; varsa geçmişten temizlenir.
  const { notifyThreshold, signalMin } = await getThresholds();
  await db.delete(signals).where(eq(signals.kind, "pre"));

  for (const m of live) {
    const sig = computeLiveSignal(m);
    if (!sig || sig.strength < signalMin) continue; // eksik veri -> sinyal üretme
    const existing = await db.query.signals.findFirst({
      where: and(eq(signals.matchId, m.id), eq(signals.kind, "live")),
    });
    if (existing) {
      if (existing.status !== "active") continue;
      const beforeGoals = existing.scoreAtSignal
        ? existing.scoreAtSignal.h + existing.scoreAtSignal.a
        : m.homeScore + m.awayScore;
      const currentGoals = m.homeScore + m.awayScore;
      if (currentGoals > beforeGoals) {
        await db
          .update(signals)
          .set({
            status: "confirmed",
            outcome: `Gol geldi ✅ (${existing.scoreAtSignal?.h ?? 0}-${existing.scoreAtSignal?.a ?? 0} → ${m.homeScore}-${m.awayScore})`,
            evaluatedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(signals.id, existing.id));
        result.signalsEvaluated++;
        continue;
      }
      await db
        .update(signals)
        .set({
          strength: Math.max(existing.strength, sig.strength),
          label: sig.label,
          target: sig.target,
          probability: sig.probability,
          reasons: sig.reasons,
          updatedAt: new Date(),
        })
        .where(eq(signals.id, existing.id));
      result.signalsUpdated++;
      if (!existing.notified && sig.strength >= notifyThreshold) {
        const r = await sendPushToAll({
          title: "🔴 CANLI — Güçlü Gol Sinyali",
          body: `${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam} • ${m.minute ?? "?"}' • Güç ${sig.strength}/100`,
          url: `/match/${encodeURIComponent(m.id)}`,
          tag: `sig-live-${m.id}`,
        });
        if (r.sent > 0) {
          result.notificationsSent += r.sent;
          await db.update(signals).set({ notified: true }).where(eq(signals.id, existing.id));
        }
      }
    } else {
      await db.insert(signals).values({
        matchId: m.id,
        kind: "live",
        label: sig.label,
        target: sig.target,
        strength: sig.strength,
        probability: sig.probability,
        reasons: sig.reasons,
        dataComplete: sig.dataComplete,
        signalMinute: sig.signalMinute,
        scoreAtSignal: { h: m.homeScore, a: m.awayScore },
      });
      result.signalsCreated++;
      if (sig.strength >= notifyThreshold) {
        const r = await sendPushToAll({
          title: "🔴 CANLI — Güçlü Gol Sinyali",
          body: `${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam} • ${m.minute ?? "?"}' • Güç ${sig.strength}/100`,
          url: `/match/${encodeURIComponent(m.id)}`,
          tag: `sig-live-${m.id}`,
        });
        if (r.sent > 0) {
          result.notificationsSent += r.sent;
          await db.update(signals).set({ notified: true }).where(and(eq(signals.matchId, m.id), eq(signals.kind, "live")));
        }
      }
    }
  }

  // 6) Biten maçlardaki aktif sinyalleri değerlendir (gerçek sonuçla karşılaştır)
  const finishedIds = deduped.filter((m) => m.status === "finished").map((m) => m.id);
  if (finishedIds.length > 0) {
    const active = await db
      .select()
      .from(signals)
      .where(and(inArray(signals.matchId, finishedIds), eq(signals.status, "active")));
    const matchMap = new Map(deduped.map((m) => [m.id, m]));
    for (const s of active) {
      const m = matchMap.get(s.matchId);
      if (!m) continue;
      const ev = evaluateSignal(
        { kind: s.kind, target: s.target, scoreAtSignal: s.scoreAtSignal },
        { homeScore: m.homeScore, awayScore: m.awayScore },
      );
      await db
        .update(signals)
        .set({
          status: ev.success ? "confirmed" : "failed",
          outcome: ev.outcome,
          evaluatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(signals.id, s.id));
      result.signalsEvaluated++;
    }
  }

  // 7) Tick meta
  await setSetting(
    "tick_meta",
    JSON.stringify({
      at: new Date().toISOString(),
      providerOk: result.providerOk,
      leaguesOk: result.leaguesOk,
      matches: result.matchesSeen,
      live: result.liveMatches,
      signalsCreated: result.signalsCreated,
      evaluated: result.signalsEvaluated,
      errors: result.errors.slice(0, 5),
    }),
  );

  result.finishedAt = new Date().toISOString();
  return result;
}
