"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { NotificationToggle } from "@/components/NotificationToggle";
import { MobileNav } from "@/components/MobileNav";
import { fmtTimeAgo } from "@/lib/format";
import { strengthLabel } from "@/lib/signals";
import type { SettingsInfo, SignalsResponse } from "@/lib/dto";

const FILTERS = [
  { key: "all", label: "Tümü" },
  { key: "active", label: "⏳ Aktif" },
  { key: "confirmed", label: "✅ Başarılı" },
  { key: "failed", label: "❌ Başarısız" },
] as const;

const THRESHOLDS = [75, 80, 85, 90] as const;

export function SignalsClient() {
  const [data, setData] = useState<SignalsResponse | null>(null);
  const [threshold, setThreshold] = useState<number>(80);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [loading, setLoading] = useState(true);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/signals?status=${filterRef.current}&limit=300`, { cache: "no-store" });
      if (res.ok) setData((await res.json()) as SignalsResponse);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const s = (await res.json()) as SettingsInfo;
        setThreshold(s.notifyThreshold);
      }
    } catch {
      // sessiz
    }
  }, []);

  const saveThreshold = async (val: number) => {
    setThreshold(val);
    setSaving(true);
    setSavedMsg(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyThreshold: val }),
      });
      if (res.ok) {
        setSavedMsg(true);
        setTimeout(() => setSavedMsg(false), 2000);
      }
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    (async () => {
      await Promise.all([load(), loadSettings()]);
      await fetch("/api/tick", { cache: "no-store" }).catch(() => {});
      await load();
    })();
  }, [load, loadSettings]);

  useEffect(() => {
    const id = setInterval(async () => {
      await fetch("/api/tick", { cache: "no-store" }).catch(() => {});
      await load();
    }, 60_000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    load();
  }, [filter, load]);

  const s = data?.stats;

  return (
    <>
      <main className="mx-auto min-h-screen max-w-4xl px-3 pb-24 pt-4 sm:px-6 sm:pb-16">
        <header className="mb-4 flex flex-wrap items-center gap-2">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-radar-500/50 bg-pitch-900">
              <span
                className="animate-sweep absolute inset-0 rounded-full"
                style={{
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, rgba(74,222,128,0.5) 40deg, transparent 80deg)",
                }}
              />
              <span className="relative text-lg">⚽</span>
            </span>
            <span className="text-base font-extrabold tracking-widest text-radar-400 sm:text-lg">GOL RADAR</span>
          </Link>
          <span className="hidden rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1 text-xs font-semibold text-radar-300 sm:inline-block">
            📡 Sinyaller &amp; Geçmiş
          </span>
          <Link
            href="/kurulum"
            className="hidden rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1 text-xs font-semibold text-radar-300 hover:border-radar-600 sm:inline-block"
          >
            📱 Kurulum
          </Link>
          <span className="ml-auto">
            <NotificationToggle />
          </span>
        </header>

        {/* özet kartlar */}
        <section className="mb-4 grid grid-cols-3 gap-2 lg:grid-cols-6">
          {[
            { label: "Toplam sinyal", value: s?.total ?? "—" },
            { label: "Aktif", value: s?.active ?? "—" },
            { label: "Başarılı", value: s?.confirmed ?? "—", cls: "text-radar-400" },
            { label: "Başarısız", value: s?.failed ?? "—", cls: "text-red-400" },
            {
              label: "Başarı oranı",
              value: s && s.successRate != null ? `%${s.successRate}` : "—",
              cls: "text-radar-300 font-extrabold",
            },
            { label: "Bildirim giden", value: s?.notified ?? "—" },
          ].map((c) => (
            <div key={c.label} className="card p-3 text-center">
              <div className={`tabular text-xl font-extrabold ${c.cls ?? "text-radar-200"}`}>{c.value}</div>
              <div className="text-[10px] uppercase tracking-wide text-radar-200/50">{c.label}</div>
            </div>
          ))}
        </section>

        {/* Bildirim eşiği ayarı */}
        <section className="card mb-4 flex flex-wrap items-center gap-2.5 px-4 py-3">
          <div>
            <div className="text-xs font-bold text-radar-200">🔔 Bildirim Eşiği (Sadece Çok Güçlü)</div>
            <div className="text-[11px] text-radar-200/50">Bu gücün altındaki sinyallerde telefon çalmaz.</div>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {THRESHOLDS.map((t) => (
              <button
                key={t}
                disabled={saving}
                onClick={() => saveThreshold(t)}
                className={`tabular rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  threshold === t
                    ? "bg-radar-500 text-pitch-950"
                    : "border border-pitch-600 bg-pitch-900 text-radar-300 hover:border-radar-500"
                }`}
              >
                %{t}+
              </button>
            ))}
          </div>
          {savedMsg && <span className="w-full text-right text-[11px] font-semibold text-radar-400">✓ Kaydedildi</span>}
        </section>

        <p className="mb-4 text-[11px] text-radar-200/50">
          Yalnızca <b className="text-radar-300">bugün canlı başlamış</b> maçlar için sinyal üretilir. Başarı oranı,
          sinyalin üretildiği andan sonra maçta gol çıkıp çıkmadığına göre gerçek sonuçla hesaplanır. Eksik veriyle
          sinyal üretilmez.
        </p>

        {/* filtreler */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === f.key
                  ? "bg-radar-500/20 text-radar-300 ring-1 ring-radar-500/60"
                  : "bg-pitch-900 text-radar-200/60 ring-1 ring-pitch-700 hover:text-radar-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="card p-10 text-center text-sm text-radar-200/60">Geçmiş yükleniyor…</div>
        ) : !data || data.items.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-sm font-semibold text-radar-100">Henüz kayıtlı canlı sinyal yok</p>
            <p className="mt-1 text-xs text-radar-200/55">
              Bugünün maçları canlı başladığında ve doğrulanmış istatistikler güçlendiğinde tüm sinyaller burada
              otomatik birikir ve sonuçlandıkça başarı oranı hesaplanır.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-full border border-pitch-600 bg-pitch-900 px-4 py-2 text-xs font-semibold text-radar-300"
            >
              ← Radara Dön
            </Link>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {data.items.map((sig) => (
              <li key={sig.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      sig.kind === "live" ? "bg-red-500/15 text-red-300" : "bg-radar-500/15 text-radar-300"
                    }`}
                  >
                    CANLI{sig.signalMinute != null ? ` • ${sig.signalMinute}'` : ""}
                  </span>
                  {sig.match ? (
                    <Link
                      href={`/match/${encodeURIComponent(sig.match.id)}`}
                      className="text-sm font-bold text-radar-100 hover:text-radar-300"
                    >
                      {sig.match.homeTeam} {sig.match.homeScore}-{sig.match.awayScore} {sig.match.awayTeam}
                    </Link>
                  ) : (
                    <span className="text-sm text-radar-200/50">{sig.matchId}</span>
                  )}
                  <span className="text-[10px] text-radar-200/40">{sig.match?.leagueCode}</span>
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      sig.status === "confirmed"
                        ? "bg-radar-500/20 text-radar-300"
                        : sig.status === "failed"
                          ? "bg-red-500/15 text-red-300"
                          : "bg-pitch-800 text-radar-200/70"
                    }`}
                  >
                    {sig.status === "confirmed" ? "✅ Başarılı" : sig.status === "failed" ? "❌ Başarısız" : "⏳ Aktif"}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-pitch-800">
                    <div
                      className={`h-full rounded-full ${
                        sig.status === "confirmed"
                          ? "bg-radar-400"
                          : sig.status === "failed"
                            ? "bg-red-500/70"
                            : "bg-radar-600"
                      }`}
                      style={{ width: `${sig.strength}%` }}
                    />
                  </div>
                  <span
                    className={`tabular w-24 text-right text-xs font-extrabold ${
                      sig.strength >= threshold ? "text-radar-400" : "text-radar-300"
                    }`}
                  >
                    %{sig.strength} {strengthLabel(sig.strength)}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-radar-200/80">
                  {sig.label}
                  {sig.scoreAtSignal && (
                    <span className="ml-2 font-normal text-radar-200/50">
                      (sinyal anı: {sig.scoreAtSignal.h}-{sig.scoreAtSignal.a})
                    </span>
                  )}
                </div>
                {sig.reasons && sig.reasons.length > 0 && (
                  <ul className="mt-1 list-inside list-disc space-y-0.5 text-[11px] text-radar-200/50">
                    {sig.reasons.slice(0, 4).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-radar-200/40">
                  <span>Oluşturulma: {fmtTimeAgo(sig.createdAt)}</span>
                  {sig.evaluatedAt && <span>Değerlendirme: {fmtTimeAgo(sig.evaluatedAt)}</span>}
                  {sig.outcome && <span className="text-radar-200/75">{sig.outcome}</span>}
                  {sig.notified && <span className="text-radar-300">🔔 bildirim gönderildi</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <MobileNav />
    </>
  );
}
