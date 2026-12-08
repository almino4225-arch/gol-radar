"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RadarGauge } from "@/components/RadarGauge";
import { NotificationToggle } from "@/components/NotificationToggle";
import { MobileNav } from "@/components/MobileNav";
import { fmtDateTime, fmtTimeAgo, statusLabelTr, clamp } from "@/lib/format";
import { strengthLabel } from "@/lib/signals";
import type { MatchDetailDto } from "@/lib/dto";

type TeamStatsLite = {
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  possession: number | null;
  xg: number | null;
  saves: number | null;
  passes: number | null;
  passPct: number | null;
  yellowCards: number | null;
  offsides: number | null;
};

function fmtPctValue(v: number | null | undefined): number | null {
  if (v == null) return null;
  return v <= 1 ? Math.round(v * 100) : Math.round(v);
}

function StatRow({
  label,
  home,
  away,
  suffix = "",
}: {
  label: string;
  home: number | null | undefined;
  away: number | null | undefined;
  suffix?: string;
}) {
  const h = home ?? 0;
  const a = away ?? 0;
  const max = Math.max(h, a, 1);
  const hw = clamp((h / max) * 100, h > 0 ? 8 : 0, 100);
  const aw = clamp((a / max) * 100, a > 0 ? 8 : 0, 100);
  const fmt = (v: number | null | undefined) => (v == null ? "—" : `${v}${suffix}`);
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5">
      <div className="flex items-center gap-2">
        <span className="tabular w-11 text-right text-sm font-bold text-radar-300">{fmt(home)}</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-pitch-800">
          <div className="h-full rounded-full bg-radar-600" style={{ width: `${hw}%` }} />
        </div>
      </div>
      <span className="px-1 text-center text-[11px] uppercase tracking-wide text-radar-200/50">{label}</span>
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-pitch-800">
          <div className="ml-auto h-full rounded-full bg-radar-600" style={{ width: `${aw}%` }} />
        </div>
        <span className="tabular w-11 text-sm font-bold text-radar-300">{fmt(away)}</span>
      </div>
    </div>
  );
}

export function MatchDetail({ matchId }: { matchId: string }) {
  const [data, setData] = useState<MatchDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}`, { cache: "no-store" });
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (res.ok) setData((await res.json()) as MatchDetailDto);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    (async () => {
      await load();
      await fetch("/api/tick", { cache: "no-store" }).catch(() => {});
      await load();
    })();
  }, [load]);

  useEffect(() => {
    const id = setInterval(async () => {
      await fetch("/api/tick", { cache: "no-store" }).catch(() => {});
      await load();
    }, 30_000);
    return () => clearInterval(id);
  }, [load]);

  if (loading && !data) {
    return (
      <>
        <main className="mx-auto max-w-3xl px-4 py-16 text-center text-radar-200/60">Radar taranıyor…</main>
        <MobileNav />
      </>
    );
  }
  if (notFound || !data) {
    return (
      <>
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-radar-200/70">Maç bulunamadı veya henüz senkronize edilmedi.</p>
          <Link href="/" className="mt-4 inline-block text-radar-400 underline">
            ← Radara dön
          </Link>
        </main>
        <MobileNav />
      </>
    );
  }

  const isLive = data.status === "live" || data.status === "halftime";
  const stats = (data.stats ?? null) as { home: TeamStatsLite; away: TeamStatsLite } | null;
  const liveSignals = data.signals.filter((s) => s.kind === "live");
  const bestSignal = [...liveSignals].sort((a, b) => b.strength - a.strength)[0] ?? null;

  const missingFields: string[] = [];
  if (isLive) {
    if (data.minute == null || data.minute <= 0) missingFields.push("dakika");
    if (!stats) {
      missingFields.push("takım istatistikleri");
    } else {
      if (stats.home.shots == null || stats.away.shots == null) missingFields.push("şut");
      if (stats.home.shotsOnTarget == null || stats.away.shotsOnTarget == null) missingFields.push("isabetli şut");
      if (stats.home.possession == null || stats.away.possession == null) missingFields.push("topla oynama");
    }
  }

  return (
    <>
      <main className="mx-auto min-h-screen max-w-3xl px-3 pb-24 pt-4 sm:px-6 sm:pb-16">
        <header className="mb-4 flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="rounded-full border border-pitch-600 bg-pitch-900 px-3.5 py-1.5 text-xs font-semibold text-radar-300 hover:border-radar-600"
          >
            ← Radar
          </Link>
          <Link
            href="/signals"
            className="hidden rounded-full border border-pitch-600 bg-pitch-900 px-3.5 py-1.5 text-xs font-semibold text-radar-300 hover:border-radar-600 sm:inline-block"
          >
            Sinyaller
          </Link>
          <span className="ml-auto">
            <NotificationToggle />
          </span>
        </header>

        <section className="card scanlines p-4 sm:p-5">
          <div className="mb-2 flex items-center gap-2 text-xs text-radar-200/50">
            <span className="truncate">
              {data.leagueName} • {data.leagueCountry}
            </span>
            {isLive && <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-red-500 animate-pulse-dot" />}
            <span
              className={`ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isLive
                  ? "bg-red-500/15 text-red-300"
                  : data.status === "finished"
                    ? "bg-pitch-700 text-radar-200/70"
                    : "bg-pitch-800 text-radar-300"
              }`}
            >
              {statusLabelTr(data.status, data.minute, data.displayClock)}
            </span>
          </div>

          <div className="flex items-center gap-3.5 sm:gap-5">
            <div className="shrink-0">
              <RadarGauge strength={bestSignal?.strength ?? null} size={108} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-base font-bold text-radar-100 sm:text-lg">{data.homeTeam}</span>
                <span className="tabular shrink-0 text-2xl font-extrabold text-radar-400 sm:text-3xl">
                  {data.status === "scheduled" ? "—" : `${data.homeScore} - ${data.awayScore}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-base font-bold text-radar-100 sm:text-lg">{data.awayTeam}</span>
                <span className="shrink-0 text-[11px] text-radar-200/50">{fmtDateTime(data.startTime)}</span>
              </div>
              {data.venue && <p className="mt-1 truncate text-[11px] text-radar-200/40">{data.venue}</p>}
              {bestSignal ? (
                <p
                  className={`mt-2 text-xs font-semibold ${
                    bestSignal.strength >= 80 ? "text-radar-400" : "text-radar-200/75"
                  }`}
                >
                  {bestSignal.label} — {strengthLabel(bestSignal.strength)} (%{bestSignal.strength})
                  {bestSignal.notified && " • 🔔 bildirim gönderildi"}
                </p>
              ) : data.status === "scheduled" ? (
                <p className="mt-2 text-xs text-radar-200/55">
                  Maç henüz başlamadı. Sinyal yalnızca maç canlı başladığında ve veriler doğrulandığında üretilir.
                </p>
              ) : missingFields.length > 0 ? (
                <p className="mt-2 text-xs text-amber-300/80">
                  Eksik veri ({missingFields.join(", ")}) — doğrulanmadan tahmin üretilmez.
                </p>
              ) : (
                <p className="mt-2 text-xs text-radar-200/55">
                  Bu maç için canlı sinyal oluşmadı (tempo eşiğin altında).
                </p>
              )}
            </div>
          </div>
        </section>

        {/* canlı istatistikler */}
        <section className="card mt-4 p-4 sm:p-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-radar-300">Canlı İstatistikler</h2>
          {stats ? (
            <>
              <StatRow label="Şut" home={stats.home.shots} away={stats.away.shots} />
              <StatRow label="İsabetli" home={stats.home.shotsOnTarget} away={stats.away.shotsOnTarget} />
              <StatRow
                label="xG"
                home={stats.home.xg != null ? Math.round(stats.home.xg * 100) / 100 : null}
                away={stats.away.xg != null ? Math.round(stats.away.xg * 100) / 100 : null}
              />
              <StatRow
                label="Topla Oyun"
                home={stats.home.possession != null ? Math.round(stats.home.possession) : null}
                away={stats.away.possession != null ? Math.round(stats.away.possession) : null}
                suffix="%"
              />
              <StatRow label="Korner" home={stats.home.corners} away={stats.away.corners} />
              <StatRow label="Faul" home={stats.home.fouls} away={stats.away.fouls} />
              <StatRow label="Kurtarış" home={stats.home.saves} away={stats.away.saves} />
              {stats.home.passes != null && <StatRow label="Pas" home={stats.home.passes} away={stats.away.passes} />}
              {stats.home.passPct != null && (
                <StatRow
                  label="Pas İsabet"
                  home={fmtPctValue(stats.home.passPct)}
                  away={fmtPctValue(stats.away.passPct)}
                  suffix="%"
                />
              )}
              <p className="mt-2 text-right text-[10px] text-radar-200/40">
                Veri: ESPN canlı akışı • son güncelleme {fmtTimeAgo(data.lastSyncedAt)}
                {stats.home.xg == null && stats.away.xg == null && " • bu maçta resmi xG yok"}
              </p>
            </>
          ) : (
            <p className="text-xs text-radar-200/50">
              {data.status === "scheduled"
                ? "Maç başladığında canlı istatistikler burada görünür."
                : "Sağlayıcı bu maç için istatistik yayınlamadı (eksik veriyle sinyal üretilmez)."}
            </p>
          )}
        </section>

        {/* goller */}
        <section className="card mt-4 p-4 sm:p-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-radar-300">Goller (Gerçek Veri)</h2>
          {data.goals.length === 0 ? (
            <p className="text-xs text-radar-200/50">Henüz gol yok.</p>
          ) : (
            <ul className="space-y-1.5">
              {data.goals.map((g) => (
                <li key={g.id} className="flex items-center gap-2 text-sm">
                  <span className="tabular w-10 rounded bg-pitch-800 px-1.5 py-0.5 text-center text-xs font-bold text-radar-300">
                    {g.minute}&apos;
                  </span>
                  <span className="font-medium text-radar-100">{g.scorer ?? "—"}</span>
                  <span className="text-xs text-radar-200/50">
                    {g.team === "home" ? data.homeTeam : data.awayTeam}{" "}
                    {g.kind && g.kind !== "Gol" ? `• ${g.kind}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* sinyaller */}
        <section className="card mt-4 p-4 sm:p-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-radar-300">Canlı Sinyaller</h2>
          {liveSignals.length === 0 ? (
            <p className="text-xs text-radar-200/50">
              Bu maç için sinyal üretilmedi. Yalnızca bugün canlı başlamış ve verisi eksiksiz maçlarda sinyal üretilir.
            </p>
          ) : (
            <ul className="space-y-3">
              {liveSignals.map((s) => (
                <li key={s.id} className="rounded-xl border border-pitch-700 bg-pitch-900/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-300">
                      CANLI{s.signalMinute != null ? ` • ${s.signalMinute}'` : ""}
                    </span>
                    <span className="text-xs font-semibold text-radar-100">{s.label}</span>
                    <span
                      className={`tabular ml-auto text-xs font-extrabold ${
                        s.strength >= 80 ? "text-radar-400 glow-strong" : "text-radar-300"
                      }`}
                    >
                      %{s.strength}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-pitch-800">
                    <div
                      className={`h-full rounded-full ${
                        s.status === "confirmed"
                          ? "bg-radar-400"
                          : s.status === "failed"
                            ? "bg-red-500/70"
                            : "bg-radar-600"
                      }`}
                      style={{ width: `${s.strength}%` }}
                    />
                  </div>
                  {s.reasons && s.reasons.length > 0 && (
                    <ul className="mt-2 list-inside list-disc space-y-0.5 text-[11px] text-radar-200/60">
                      {s.reasons.slice(0, 4).map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        s.status === "confirmed"
                          ? "bg-radar-500/20 text-radar-300"
                          : s.status === "failed"
                            ? "bg-red-500/15 text-red-300"
                            : "bg-pitch-800 text-radar-200/70"
                      }`}
                    >
                      {s.status === "confirmed" ? "✅ Başarılı" : s.status === "failed" ? "❌ Başarısız" : "⏳ Aktif"}
                    </span>
                    {s.outcome && <span className="text-radar-200/60">{s.outcome}</span>}
                    <span className="ml-auto text-radar-200/40">{fmtTimeAgo(s.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <MobileNav />
    </>
  );
}
