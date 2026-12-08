"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RadarGauge } from "@/components/RadarGauge";
import { fmtDateTime, fmtTimeAgo, statusLabelTr } from "@/lib/format";
import { strengthLabel } from "@/lib/signals";
import type { LeagueOption, MatchCounts, MatchItem, MatchesResponse, SettingsInfo } from "@/lib/dto";

const STATUS_FILTERS = [
  { key: "live", label: "🔴 Canlı" },
  { key: "scheduled", label: "Yaklaşan" },
  { key: "finished", label: "Biten" },
  { key: "all", label: "Tümü" },
] as const;

export function Dashboard() {
  const [items, setItems] = useState<MatchItem[]>([]);
  const [counts, setCounts] = useState<MatchCounts | null>(null);
  const [allLeagues, setAllLeagues] = useState<LeagueOption[]>([]);
  const [nextMatch, setNextMatch] = useState<MatchesResponse["nextMatch"]>(null);
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]["key"]>("live");
  const [league, setLeague] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [ticking, setTicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTempPreview, setIsTempPreview] = useState(false);
  const [hideBanner, setHideBanner] = useState(false);

  const filterRef = useRef(filter);
  const leagueRef = useRef(league);
  filterRef.current = filter;
  leagueRef.current = league;

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hostname.endsWith(".e2b.app")) {
      setIsTempPreview(true);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/matches?status=${filterRef.current}&league=${encodeURIComponent(leagueRef.current)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = (await res.json()) as MatchesResponse;
      setItems(data.items ?? []);
      setCounts(data.counts ?? null);
      setAllLeagues(data.allLeagues ?? []);
      setNextMatch(data.nextMatch ?? null);
      setError(null);
    } catch {
      setError("Maç listesi alınamadı. Üstteki Yenile düğmesine dokun.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const sres = await fetch("/api/settings", { cache: "no-store" });
      if (sres.ok) setSettings((await sres.json()) as SettingsInfo);
    } catch {
      // sessiz
    }
  }, []);

  const tick = useCallback(
    async (force = false) => {
      setTicking(true);
      try {
        await fetch(force ? "/api/tick?force=1" : "/api/tick", { cache: "no-store" });
        await loadSettings();
      } catch {
        // sessiz
      } finally {
        setTicking(false);
      }
    },
    [loadSettings],
  );

  // İlk yükleme: önce DB'deki veriyi anında göster, arkada canlı senkron yap
  useEffect(() => {
    (async () => {
      await Promise.all([load(), loadSettings()]);
      await tick(false);
      await load();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 60 sn'de bir otomatik senkron + yenile
  useEffect(() => {
    const id = setInterval(async () => {
      await tick(false);
      await load();
    }, 60_000);
    return () => clearInterval(id);
  }, [tick, load]);

  useEffect(() => {
    load();
  }, [filter, league, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (!q) return items;
    return items.filter(
      (m) =>
        m.homeTeam.toLocaleLowerCase("tr-TR").includes(q) ||
        m.awayTeam.toLocaleLowerCase("tr-TR").includes(q) ||
        m.leagueName.toLocaleLowerCase("tr-TR").includes(q) ||
        m.leagueCountry.toLocaleLowerCase("tr-TR").includes(q),
    );
  }, [items, query]);

  const meta = settings?.tickMeta;
  const threshold = settings?.notifyThreshold ?? 80;

  const badgeCount = (k: (typeof STATUS_FILTERS)[number]["key"]) => {
    if (!counts) return null;
    if (k === "live") return counts.live;
    if (k === "scheduled") return counts.scheduled;
    if (k === "finished") return counts.finished;
    return counts.all;
  };

  return (
    <div>
      {/* Geçici test adresi uyarısı */}
      {isTempPreview && !hideBanner && (
        <div className="mb-3 flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100/90">
          <span className="mt-0.5 shrink-0 text-sm">⚠️</span>
          <div className="min-w-0 flex-1">
            <b>Geçici test önizlemesi:</b> Bu <code className="rounded bg-black/40 px-1">.e2b.app</code> linki oturum
            kapanınca <b>403 / siyah ekran</b> verir. Telefonuna kalıcı eklemek için{" "}
            <Link href="/kurulum" className="font-bold text-radar-300 underline">
              resimli kurulum rehberine
            </Link>{" "}
            bak.
          </div>
          <button
            onClick={() => setHideBanner(true)}
            aria-label="Uyarıyı kapat"
            className="shrink-0 rounded px-1.5 py-0.5 text-amber-200/70 hover:text-amber-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Veri sağlayıcı durum çubuğu */}
      <div className="card scanlines mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-xs">
        <span
          className={`inline-block h-2 w-2 shrink-0 rounded-full ${
            meta == null
              ? "bg-amber-400 animate-pulse-dot"
              : meta.providerOk
                ? "bg-radar-400 animate-pulse-dot"
                : "bg-red-500 animate-blink"
          }`}
        />
        <span className="font-semibold text-radar-300">
          {meta == null
            ? "Canlı veri taranıyor…"
            : meta.providerOk
              ? "Canlı veri bağlı • ESPN API"
              : "Sağlayıcıya ulaşılamadı"}
        </span>
        <span className="text-[11px] text-radar-200/55">
          {meta?.leaguesOk ? `${meta.leaguesOk} lig` : "—"} • {meta?.at ? fmtTimeAgo(meta.at) : "bekleniyor"}
        </span>
        <button
          onClick={async () => {
            await tick(true);
            await load();
          }}
          disabled={ticking}
          className="ml-auto rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1 text-[11px] font-semibold text-radar-300 transition hover:border-radar-500 disabled:opacity-50"
        >
          {ticking ? "Taranıyor…" : "⟳ Yenile"}
        </button>
      </div>

      {/* Özet KPI kartları */}
      <section className="mb-4 grid grid-cols-4 gap-2">
        <button
          onClick={() => setFilter("live")}
          className="card p-2.5 text-center transition hover:border-radar-500/40"
        >
          <div className="tabular text-lg font-extrabold text-radar-400">{counts?.live ?? "—"}</div>
          <div className="text-[10px] text-radar-200/55">Canlı</div>
        </button>
        <button
          onClick={() => setFilter("all")}
          className="card p-2.5 text-center transition hover:border-radar-500/40"
        >
          <div className="tabular text-lg font-extrabold text-radar-100">{counts?.all ?? "—"}</div>
          <div className="text-[10px] text-radar-200/55">Maç</div>
        </button>
        <Link href="/signals" className="card p-2.5 text-center transition hover:border-radar-500/40">
          <div className="tabular text-lg font-extrabold text-radar-300">{counts?.strongSignals ?? "—"}</div>
          <div className="text-[10px] text-radar-200/55">%{threshold}+ Sinyal</div>
        </Link>
        <Link href="/signals" className="card p-2.5 text-center transition hover:border-radar-500/40">
          <div className="tabular text-lg font-extrabold text-radar-200">
            {counts && counts.successRate != null ? `%${counts.successRate}` : "—"}
          </div>
          <div className="text-[10px] text-radar-200/55">Başarı</div>
        </Link>
      </section>

      {/* Filtreler + arama */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex w-full gap-1.5 overflow-x-auto pb-0.5 sm:w-auto">
          {STATUS_FILTERS.map((f) => {
            const cnt = badgeCount(f.key);
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f.key
                    ? "bg-radar-500/20 text-radar-300 ring-1 ring-radar-500/60"
                    : "bg-pitch-900 text-radar-200/60 ring-1 ring-pitch-700 hover:text-radar-300"
                }`}
              >
                {f.label}
                {cnt != null && <span className="tabular ml-1 text-[10px] opacity-75">({cnt})</span>}
              </button>
            );
          })}
        </div>

        <div className="flex w-full flex-1 gap-2 sm:w-auto">
          <select
            value={league}
            onChange={(e) => setLeague(e.target.value)}
            aria-label="Lig seç"
            className="min-w-0 flex-1 rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1.5 text-xs text-radar-200 outline-none sm:max-w-[210px]"
          >
            <option value="all">Tüm ligler ({allLeagues.length})</option>
            {allLeagues.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.country})
              </option>
            ))}
          </select>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Takım / lig ara…"
            className="min-w-0 flex-1 rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1.5 text-xs text-radar-100 placeholder:text-radar-200/35 outline-none focus:border-radar-500/60 sm:max-w-[190px]"
          />
        </div>
      </div>

      {/* Kural şeridi */}
      <p className="mb-3 text-[11px] text-radar-200/50">
        🎯 Kural aktif: Gol sinyali yalnızca <b className="text-radar-300">bugün canlı başlamış</b> ve istatistiği tam
        maçlarda üretilir • Bildirim eşiği <b className="text-radar-300">%{threshold}+</b>
      </p>

      {loading ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <RadarGauge strength={null} size={76} showLabel={false} />
          <p className="text-sm text-radar-200/70">Radar taranıyor, canlı veriler çekiliyor…</p>
        </div>
      ) : error ? (
        <div className="card border-red-900/60 p-8 text-center">
          <p className="text-sm text-red-300">{error}</p>
          <button
            onClick={async () => {
              await tick(true);
              await load();
            }}
            className="mt-4 rounded-full bg-radar-500/20 px-4 py-2 text-xs font-bold text-radar-300 ring-1 ring-radar-500/50"
          >
            ⟳ Tekrar Dene
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-5 py-9 text-center">
          <RadarGauge strength={null} size={84} showLabel={false} />
          {filter === "live" && league === "all" && !query.trim() ? (
            <>
              <h2 className="text-sm font-bold text-radar-100">Şu an canlı oynanan maç yok</h2>
              <p className="max-w-sm text-xs leading-relaxed text-radar-200/60">
                Dünya ligleri her 60 saniyede bir otomatik taranıyor. Bir maç canlı başladığında ve şut / isabetli şut /
                topla oynama verileri doğrulandığında gol radarı devreye girer.
              </p>
              {nextMatch && (
                <Link
                  href={`/match/${encodeURIComponent(nextMatch.id)}`}
                  className="mt-1 rounded-xl border border-pitch-600 bg-pitch-900/80 px-4 py-2.5 text-left transition hover:border-radar-500/50"
                >
                  <div className="text-[10px] uppercase tracking-wider text-radar-400">Sıradaki Maç</div>
                  <div className="mt-0.5 text-xs font-bold text-radar-100">
                    {nextMatch.homeTeam} – {nextMatch.awayTeam}
                  </div>
                  <div className="text-[11px] text-radar-200/55">
                    {nextMatch.leagueName} • {fmtDateTime(nextMatch.startTime)}
                  </div>
                </Link>
              )}
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => setFilter("scheduled")}
                  className="rounded-full bg-radar-500 px-4 py-2 text-xs font-bold text-pitch-950 transition hover:bg-radar-400"
                >
                  Yaklaşan Maçları Gör ({counts?.scheduled ?? 0})
                </button>
                <button
                  onClick={() => setFilter("all")}
                  className="rounded-full border border-pitch-600 bg-pitch-900 px-4 py-2 text-xs font-semibold text-radar-300"
                >
                  Tümünü Gör ({counts?.all ?? 0})
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-radar-200/70">Seçili filtrede maç bulunamadı.</p>
              <button
                onClick={() => {
                  setFilter("all");
                  setLeague("all");
                  setQuery("");
                }}
                className="rounded-full border border-pitch-600 bg-pitch-900 px-4 py-1.5 text-xs font-semibold text-radar-300"
              >
                Filtreleri Temizle
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => (
            <MatchCard key={m.id} m={m} threshold={threshold} />
          ))}
        </div>
      )}
    </div>
  );
}

function MatchCard({ m, threshold }: { m: MatchItem; threshold: number }) {
  const isLive = m.status === "live" || m.status === "halftime";
  const sig = m.signal;
  const isStrong = sig != null && sig.strength >= threshold;

  return (
    <Link
      href={`/match/${encodeURIComponent(m.id)}`}
      className={`card group flex items-center gap-3 p-3.5 transition hover:border-radar-500/50 hover:bg-pitch-800/70 ${
        isStrong ? "ring-1 ring-radar-400/60" : ""
      }`}
    >
      <div className="shrink-0">
        <RadarGauge strength={sig?.strength ?? null} size={78} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-1.5 text-[11px] text-radar-200/50">
          <span className="truncate">
            {m.leagueName} • {m.leagueCountry}
          </span>
          {isLive && <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-red-500 animate-pulse-dot" />}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-radar-100">{m.homeTeam}</span>
          <span className="tabular shrink-0 text-sm font-bold text-radar-300">
            {m.status === "scheduled" ? "—" : `${m.homeScore} - ${m.awayScore}`}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-radar-100">{m.awayTeam}</span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isLive
                ? "bg-red-500/15 text-red-300"
                : m.status === "finished"
                  ? "bg-pitch-700 text-radar-200/70"
                  : "bg-pitch-800 text-radar-300"
            }`}
          >
            {statusLabelTr(m.status, m.minute, m.displayClock)}
          </span>
        </div>
        <div className="mt-1.5 truncate text-[11px] text-radar-200/50">
          {sig ? (
            <span className={isStrong ? "font-bold text-radar-400" : "text-radar-200/75"}>
              {isStrong ? "🔔 " : ""}
              {sig.label} • {strengthLabel(sig.strength)} %{sig.strength}
            </span>
          ) : (
            <span>
              {m.status === "scheduled"
                ? `Başlangıç: ${fmtDateTime(m.startTime)}`
                : m.status === "finished"
                  ? "Canlı sinyal oluşmadı"
                  : "İstatistik doğrulanıyor / zayıf"}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
