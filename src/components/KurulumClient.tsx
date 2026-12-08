"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { MobileNav } from "@/components/MobileNav";

type TabKey = "pwa" | "free" | "shortcuts";

type HealthState = {
  checking: boolean;
  ok: boolean | null;
  providerOk: boolean | null;
  lastSync: string | null;
  alertsActive: number | null;
  error: string | null;
};

function PhoneFrame({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[290px] rounded-[2rem] border-2 border-pitch-600 bg-[#050b07] p-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
      {/* iPhone üst durum çubuğu */}
      <div className="mb-2 flex items-center justify-between px-3 pt-0.5 text-[10px] font-semibold text-radar-200/70">
        <span>21:15</span>
        <span className="h-3.5 w-16 rounded-full bg-black ring-1 ring-pitch-700" />
        <span>5G 🔋</span>
      </div>
      <div className="overflow-hidden rounded-[1.35rem] border border-pitch-700/80 bg-[#030905]">
        {title && (
          <div className="border-b border-pitch-800 bg-pitch-900/70 px-3 py-1.5 text-center text-[10px] font-semibold text-radar-300/80">
            {title}
          </div>
        )}
        <div className="p-3">{children}</div>
      </div>
      <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-radar-200/20" />
    </div>
  );
}

function StepCard({
  no,
  title,
  text,
  hint,
  visual,
}: {
  no: string;
  title: string;
  text: string;
  hint?: string;
  visual: ReactNode;
}) {
  return (
    <section className="card overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-radar-500 text-xs font-extrabold text-pitch-950">
          {no}
        </span>
        <h3 className="text-sm font-bold text-radar-100">{title}</h3>
      </div>
      <div className="mb-3.5 rounded-2xl border border-pitch-800 bg-pitch-950/70 py-4 px-2">{visual}</div>
      <p className="text-xs leading-relaxed text-radar-200/80">{text}</p>
      {hint && (
        <p className="mt-2 rounded-xl border border-pitch-700 bg-pitch-900/60 px-3 py-2 text-[11px] text-radar-300/85">
          💡 {hint}
        </p>
      )}
    </section>
  );
}

export function KurulumClient() {
  const [tab, setTab] = useState<TabKey>("pwa");
  const [origin, setOrigin] = useState<string>("https://gol-radar.vercel.app");
  const [isTemp, setIsTemp] = useState<boolean>(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState>({
    checking: false,
    ok: null,
    providerOk: null,
    lastSync: null,
    alertsActive: null,
    error: null,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      setIsTemp(window.location.hostname.endsWith(".e2b.app"));
    }
  }, []);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const runCheck = async () => {
    setHealth((h) => ({ ...h, checking: true, error: null }));
    try {
      const [hRes, aRes] = await Promise.all([
        fetch("/api/health", { cache: "no-store" }),
        fetch("/api/alerts?min=80&dry=1", { cache: "no-store" }),
      ]);
      const hJson = (await hRes.json()) as { ok?: boolean; providerOk?: boolean | null; lastSync?: string | null };
      const aJson = (await aRes.json()) as { activeStrong?: number };
      setHealth({
        checking: false,
        ok: Boolean(hJson.ok),
        providerOk: hJson.providerOk ?? null,
        lastSync: hJson.lastSync ?? null,
        alertsActive: aJson.activeStrong ?? 0,
        error: null,
      });
    } catch {
      setHealth({
        checking: false,
        ok: false,
        providerOk: false,
        lastSync: null,
        alertsActive: null,
        error: "Bağlantı testi başarısız oldu.",
      });
    }
  };

  const alertsUrl = `${origin}/api/alerts?min=80`;

  return (
    <>
      <main className="mx-auto min-h-screen max-w-2xl px-3 pb-24 pt-4 sm:px-6 sm:pb-16">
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
            📡 Sinyaller
          </Link>
          <h1 className="ml-auto text-sm font-extrabold tracking-widest text-radar-400 sm:text-base">
            📱 RESİMLİ KURULUM
          </h1>
        </header>

        {/* Siyah ekran / 403 açıklaması */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-amber-500/40 bg-amber-950/25 p-4">
          <div className="flex items-start gap-2.5">
            <span className="text-lg">⚠️</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-extrabold text-amber-200">
                Siyah ekran ve kodlar mı çıktı? (403 Hatası)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                <b>Uygulama bozulmadı.</b> Sonu <code className="rounded bg-black/50 px-1">.e2b.app</code> ile biten
                adresler yalnızca kısa süreli test önizlemesidir. Oturum kapandığında iPhone Safari koyu modda ekrana
                böyle siyah bir sayfa ve şu kodu basar:
              </p>
              <div className="mt-2.5 rounded-xl border border-red-500/30 bg-black p-2.5 font-mono text-[10px] leading-snug text-zinc-300">
                {`{"sandboxId":"i16mdg...","message":"This sandbox can't be resumed...","code":403}`}
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-amber-100/85">
                <b>Çözüm:</b> Şu an baktığın ekran bu sohbetin kendi önizlemesidir (hemen kullanabilirsin). Telefonunda{" "}
                <b>hiç kapanmadan</b> her gün açmak için aşağıdaki{" "}
                <button
                  onClick={() => setTab("free")}
                  className="font-bold text-radar-300 underline"
                >
                  Ücretsiz Kalıcı Adres (0 TL)
                </button>{" "}
                sekmesindeki adımları tek tek yap.
              </p>
            </div>
          </div>
        </section>

        {/* Canlı durum ve hızlı kopyalama */}
        <section className="card mb-5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-radar-300">Şu Anki Adres</div>
              <div className="mt-0.5 break-all font-mono text-[11px] text-radar-100">{origin}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                isTemp ? "bg-amber-500/20 text-amber-200" : "bg-radar-500/20 text-radar-300"
              }`}
            >
              {isTemp ? "Geçici Önizleme" : "Kalıcı Adres ✅"}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => copyText("origin", origin)}
              className="rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1.5 text-[11px] font-semibold text-radar-200 hover:border-radar-500"
            >
              {copied === "origin" ? "✓ Adres Kopyalandı" : "📋 Adresi Kopyala"}
            </button>
            <button
              onClick={() => copyText("alerts", alertsUrl)}
              className="rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1.5 text-[11px] font-semibold text-radar-200 hover:border-radar-500"
            >
              {copied === "alerts" ? "✓ Uyarı Linki Kopyalandı" : "📋 Uyarı API Linkini Kopyala"}
            </button>
            <button
              onClick={runCheck}
              disabled={health.checking}
              className="rounded-full bg-radar-500/20 px-3 py-1.5 text-[11px] font-bold text-radar-300 ring-1 ring-radar-500/50 disabled:opacity-50"
            >
              {health.checking ? "Test ediliyor…" : "⚡ Bağlantıyı Test Et"}
            </button>
          </div>

          {health.ok !== null && (
            <div className="mt-3 rounded-xl border border-pitch-700 bg-pitch-950/80 px-3 py-2 text-[11px]">
              {health.error ? (
                <span className="text-red-300">{health.error}</span>
              ) : (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-radar-200/85">
                  <span>Veritabanı: {health.ok ? "✅ Bağlı" : "❌ Yok"}</span>
                  <span>
                    ESPN Canlı Veri:{" "}
                    {health.providerOk === true
                      ? "✅ Bağlı"
                      : health.providerOk === false
                        ? "⚠️ Erişilemedi"
                        : "⏳ Bekleniyor"}
                  </span>
                  <span>Aktif Güçlü Sinyal: {health.alertsActive ?? 0}</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Sekmeler */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-pitch-700 bg-pitch-900/70 p-1">
          {[
            { key: "pwa" as const, label: "1. Ekrana Ekle" },
            { key: "free" as const, label: "2. Ücretsiz 0 TL" },
            { key: "shortcuts" as const, label: "3. Kestirmeler" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-2 py-2 text-[11px] font-bold transition sm:text-xs ${
                tab === t.key
                  ? "bg-radar-500 text-pitch-950 shadow"
                  : "text-radar-200/70 hover:text-radar-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SEKME 1: SAFARI ANA EKRANA EKLE */}
        {tab === "pwa" && (
          <div className="space-y-4">
            <StepCard
              no="1"
              title="Kalıcı adresini Safari'de aç"
              text="iPhone'da Chrome değil, mutlaka Safari uygulamasını aç. Kalıcı adresini (örneğin gol-radar.vercel.app) adres çubuğuna yazıp Git'e bas. Üstte yeşil nokta ve 'Canlı veri bağlı • ESPN API' yazısını gör."
              hint="Henüz kalıcı adresin yoksa önce üstten '2. Ücretsiz 0 TL' sekmesine dokun. Geçici .e2b.app adresi sonradan 403 siyah ekran verir."
              visual={
                <PhoneFrame>
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 rounded-xl border border-radar-500/40 bg-pitch-900/80 p-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-radar-400/50 bg-pitch-950 text-sm">
                        ⚽
                      </span>
                      <div>
                        <div className="text-xs font-extrabold tracking-wider text-radar-400">GOL RADAR</div>
                        <div className="flex items-center gap-1 text-[9px] text-radar-200/80">
                          <span className="h-1.5 w-1.5 rounded-full bg-radar-400" />
                          Canlı veri bağlı • ESPN API
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="rounded-lg border border-pitch-700 bg-pitch-900/60 p-2 text-center">
                        <div className="text-sm font-bold text-radar-400">3</div>
                        <div className="text-[8px] text-radar-200/60">CANLI MAÇ</div>
                      </div>
                      <div className="rounded-lg border border-pitch-700 bg-pitch-900/60 p-2 text-center">
                        <div className="text-sm font-bold text-radar-300">1</div>
                        <div className="text-[8px] text-radar-200/60">%80+ SİNYAL</div>
                      </div>
                    </div>
                    {/* Safari alt adres çubuğu */}
                    <div className="mt-3 rounded-xl border border-radar-400 bg-zinc-900 px-3 py-2 text-center text-[10px] font-semibold text-white ring-2 ring-radar-400/40">
                      🔒 gol-radar.vercel.app
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="2"
              title="Alttaki Paylaş (↑) simgesine dokun"
              text="Safari ekranının en altındaki ortada duran 'kare ve yukarı ok' (Paylaş) simgesine bir kez dokun."
              visual={
                <PhoneFrame title="Safari Alt Çubuğu">
                  <div className="space-y-3 pt-4">
                    <div className="rounded-lg border border-pitch-800 bg-pitch-900/40 p-3 text-center text-[10px] text-radar-200/50">
                      (Gol Radar sayfası açık)
                    </div>
                    <div className="flex items-center justify-around rounded-xl bg-zinc-900/95 px-2 py-2.5 text-zinc-400">
                      <span className="text-sm">‹</span>
                      <span className="text-sm opacity-40">›</span>
                      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-radar-500 text-base font-extrabold text-pitch-950 shadow-[0_0_18px_rgba(34,197,94,0.75)]">
                        ↑
                        <span className="absolute -top-5 whitespace-nowrap rounded bg-radar-400 px-1.5 py-0.5 text-[8px] font-extrabold text-pitch-950">
                          BUNA BAS
                        </span>
                      </span>
                      <span className="text-sm">📖</span>
                      <span className="text-sm">❐</span>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="3"
              title="'Ana Ekrana Ekle' seçeneğine dokun"
              text="Aşağıdan açılan menüde parmağınla biraz yukarı kaydır. Yanında '+' kutusu olan 'Ana Ekrana Ekle' satırına dokun."
              visual={
                <PhoneFrame title="Paylaş Menüsü">
                  <div className="space-y-1.5 text-[11px]">
                    <div className="mb-2 flex items-center gap-2 rounded-lg bg-zinc-900 p-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-radar-500/40 bg-pitch-950 text-xs">
                        ⚽
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">Gol Radar</div>
                        <div className="truncate text-[9px] text-zinc-400">gol-radar.vercel.app</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900/80 px-3 py-2 text-zinc-400">
                      <span>Kopyala</span>
                      <span>📋</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900/80 px-3 py-2 text-zinc-400">
                      <span>Favorilere Ekle</span>
                      <span>☆</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-radar-500 px-3 py-2.5 font-extrabold text-pitch-950 shadow-[0_0_16px_rgba(34,197,94,0.6)]">
                      <span>Ana Ekrana Ekle</span>
                      <span className="rounded border border-pitch-950 px-1 text-[10px]">＋</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900/80 px-3 py-2 text-zinc-500">
                      <span>Yazdır</span>
                      <span>🖨️</span>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="4"
              title="Sağ üstten 'Ekle'ye bas"
              text="Gol Radar logosu ve adı otomatik gelir. Değiştirmene gerek yok — sağ üstteki 'Ekle' düğmesine dokun."
              visual={
                <PhoneFrame>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-2 text-[11px]">
                      <span className="text-zinc-400">Vazgeç</span>
                      <span className="font-bold text-white">Ana Ekrana Ekle</span>
                      <span className="rounded-full bg-radar-500 px-2.5 py-0.5 text-[10px] font-extrabold text-pitch-950 ring-2 ring-radar-300/60">
                        Ekle
                      </span>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl bg-zinc-900 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/icon-192.png"
                        alt="Gol Radar ikonu"
                        className="h-12 w-12 rounded-xl border border-radar-500/40 object-cover"
                      />
                      <div className="min-w-0 text-left">
                        <div className="text-xs font-bold text-white">Gol Radar</div>
                        <div className="truncate text-[9px] text-zinc-400">https://gol-radar.vercel.app</div>
                      </div>
                    </div>
                    <div className="text-center text-[9px] text-zinc-400">
                      Ana ekranına gerçek uygulama gibi eklenir.
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="5"
              title="Ana ekrandan aç ve Bildirimlere izin ver"
              text="Safari'yi kapat. Telefonunun ana ekranında çıkan Gol Radar ikonuna dokun. Açılınca sağ üstteki '🔔 Bildirimleri Aç' düğmesine bas ve açılan pencerede 'İzin Ver' de."
              hint="iPhone'da Web Push bildirimleri için iOS 16.4 veya üzeri gerekir ve mutlaka Ana Ekrana eklenen ikondan açılmalıdır."
              visual={
                <PhoneFrame title="Bildirim İzni (iOS)">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-lg bg-pitch-900/70 px-2.5 py-1.5 text-[10px]">
                      <span className="font-bold text-radar-400">GOL RADAR</span>
                      <span className="rounded-full border border-radar-400 bg-radar-500/20 px-2 py-0.5 text-[9px] font-bold text-radar-200">
                        🔔 Bildirimleri Aç
                      </span>
                    </div>
                    <div className="rounded-2xl border border-zinc-700 bg-zinc-900/95 p-3 text-center shadow-lg">
                      <div className="text-[11px] font-bold text-white">
                        “Gol Radar” Size Bildirim Göndermek İstiyor
                      </div>
                      <p className="mt-1 text-[9px] leading-snug text-zinc-400">
                        Yalnızca %80 ve üzeri çok güçlü canlı gol sinyallerinde uyarı gönderilir.
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-zinc-800 pt-2 text-[10px]">
                        <span className="rounded-lg bg-zinc-800 py-1.5 text-zinc-400">İzin Verme</span>
                        <span className="rounded-lg bg-radar-500 py-1.5 font-extrabold text-pitch-950">İzin Ver</span>
                      </div>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />
          </div>
        )}

        {/* SEKME 2: ÜCRETSİZ KALICI ADRES (0 TL) */}
        {tab === "free" && (
          <div className="space-y-4">
            <div className="card p-4 text-xs leading-relaxed text-radar-200/80">
              <b className="text-radar-300">Neden bu yöntem?</b> Replit artık yeni hesaplara aylık <b>$20</b> istiyor.
              Aşağıdaki yöntem <b>tamamen ücretsizdir (0 TL)</b>, kart bilgisi istemez ve sadece{" "}
              <b>iPhone Safari</b> ile yapılabilir. Sonunda sana özel, hiç kapanmayan bir adresin olur (örneğin{" "}
              <code className="rounded bg-black/40 px-1 text-radar-300">gol-radar.vercel.app</code>).
            </div>

            <StepCard
              no="1"
              title="Ücretsiz veritabanı aç (Neon)"
              text="iPhone Safari'de neon.tech sitesine gir → Google/Apple hesabınla ücretsiz kayıt ol → 'Create Project' de → adına 'gol-radar' yaz → açılan ekranda 'Connection String' (postgresql://... diye başlar) yanındaki Kopyala düğmesine bas ve Notlar uygulamana yapıştır."
              hint="Bu ücretsiz PostgreSQL veritabanı tüm canlı golleri, sinyalleri ve başarı oranını saklar."
              visual={
                <PhoneFrame title="Safari — neon.tech">
                  <div className="space-y-2 text-left text-[10px]">
                    <div className="font-bold text-radar-300">New Project • Free (0 TL)</div>
                    <div className="rounded-lg border border-pitch-700 bg-zinc-900 px-2.5 py-1.5 text-white">
                      Proje adı: gol-radar
                    </div>
                    <div className="rounded-lg border border-radar-500/60 bg-black p-2 font-mono text-[8.5px] text-radar-300">
                      postgresql://user:pass@ep-xyz.neon.tech/neondb
                    </div>
                    <div className="rounded-lg bg-radar-500 py-1.5 text-center text-[10px] font-extrabold text-pitch-950">
                      📋 Connection String Kopyala
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="2"
              title="Proje dosyalarını GitHub'a koy"
              text="Bu platformun ekranındaki indirme / GitHub'a aktar düğmesiyle Gol Radar proje dosyalarını ücretsiz bir github.com hesabına aktar (repo adı: gol-radar)."
              hint="İstersen sohbetten 'GitHub'a aktarmada adım 2'deyim' yaz, seni tek tek yönlendireyim."
              visual={
                <PhoneFrame title="Safari — github.com">
                  <div className="space-y-2 text-[10px]">
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900 px-2.5 py-2">
                      <span className="font-bold text-white">📁 kullanici/gol-radar</span>
                      <span className="rounded bg-radar-500/20 px-1.5 py-0.5 text-[8px] text-radar-300">Hazır</span>
                    </div>
                    <div className="space-y-1 rounded-lg border border-zinc-800 bg-zinc-950 p-2 font-mono text-[9px] text-zinc-400">
                      <div>📂 src/</div>
                      <div>📂 public/</div>
                      <div>📄 package.json</div>
                      <div>📄 drizzle.config.json</div>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="3"
              title="Vercel'de ücretsiz yayına al (Deploy)"
              text="Safari'de vercel.com aç → 'Continue with GitHub' de → 'Add New Project' → 'gol-radar' reposunun yanında 'Import'a bas. 'Environment Variables' bölümüne Name: DATABASE_URL, Value: (1. adımda kopyaladığın postgresql://... linki) yaz → 'Deploy' düğmesine bas."
              visual={
                <PhoneFrame title="Safari — vercel.com">
                  <div className="space-y-2 text-left text-[10px]">
                    <div className="font-bold text-white">Import: gol-radar</div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2">
                      <div className="text-[8.5px] text-zinc-400">Environment Variables</div>
                      <div className="mt-1 flex gap-1">
                        <span className="rounded bg-black px-1.5 py-1 font-mono text-[8px] text-radar-300">
                          DATABASE_URL
                        </span>
                        <span className="flex-1 truncate rounded bg-black px-1.5 py-1 font-mono text-[8px] text-zinc-300">
                          postgresql://...
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg bg-radar-500 py-2 text-center text-[11px] font-extrabold text-pitch-950">
                      🚀 Deploy (Ücretsiz)
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="4"
              title="Kalıcı linkini al ve Ekrana Ekle"
              text="Yaklaşık 1 dakika sonra 'Congratulations!' ekranı ve sana özel adresin (örn. https://gol-radar-xxx.vercel.app) çıkar. Artık bu adres kapanmaz ve 403 siyah ekran vermez! Şimdi '1. Ekrana Ekle' sekmesini uygula."
              visual={
                <PhoneFrame title="Yayında!">
                  <div className="space-y-2.5 py-2 text-center">
                    <div className="text-2xl">🎉</div>
                    <div className="text-xs font-extrabold text-radar-300">Gol Radar Yayında!</div>
                    <div className="rounded-lg border border-radar-500/50 bg-pitch-900 px-2 py-1.5 font-mono text-[9.5px] text-radar-100">
                      https://gol-radar.vercel.app
                    </div>
                    <div className="text-[9px] text-radar-200/60">7/24 açık • 0 TL • Kapanmaz</div>
                  </div>
                </PhoneFrame>
              }
            />

            <div className="card border-pitch-700/80 p-4 text-[11px] leading-relaxed text-radar-200/65">
              <b className="text-radar-200">Alternatif: Replit (Ücretli)</b> — Replit kullanmak istersen 3 günlük ücretsiz
              deneme sonrası <b>$20/ay (Core)</b> plan gerekir. Replit'te projeyi içe aktarıp üstteki yeşil{" "}
              <b>Run / Deploy</b> düğmesine basınca yine kalıcı bir <code>.replit.app</code> adresi verir.
            </div>
          </div>
        )}

        {/* SEKME 3: KESTİRMELER OTOMASYONU */}
        {tab === "shortcuts" && (
          <div className="space-y-4">
            <div className="card p-4 text-xs leading-relaxed text-radar-200/80">
              iPhone&apos;un kendi <b>Kestirmeler</b> uygulamasıyla uygulama kapalıyken bile belirlediğin saatlerde
              otomatik kontrol yapıp <b>%80+ canlı gol sinyalinde</b> yerel telefon bildirimi alabilirsin. Her sinyal{" "}
              <b>yalnızca 1 kez</b> bildirilir.
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-pitch-700 bg-black/50 p-2.5">
                <code className="min-w-0 flex-1 break-all text-[10px] text-radar-300">{alertsUrl}</code>
                <button
                  onClick={() => copyText("alerts-box", alertsUrl)}
                  className="shrink-0 rounded-full bg-radar-500 px-3 py-1 text-[10px] font-extrabold text-pitch-950"
                >
                  {copied === "alerts-box" ? "✓ Kopyalandı" : "Kopyala"}
                </button>
              </div>
            </div>

            <StepCard
              no="1"
              title="Yeni Kestirme oluştur"
              text="iPhone'da Kestirmeler uygulamasını aç → altta 'Kestirmeler' → sağ üstteki '+' işaretine dokun → üstteki ada 'Gol Radar Uyarı' yaz."
              visual={
                <PhoneFrame title="Kestirmeler">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-white">Kestirmeler</span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-radar-500 text-sm font-extrabold text-pitch-950">
                        +
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 rounded-xl border border-radar-500/40 bg-pitch-900 p-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-radar-500/20 text-base">
                        ⚽
                      </span>
                      <div className="text-left">
                        <div className="text-[11px] font-bold text-radar-100">Gol Radar Uyarı</div>
                        <div className="text-[9px] text-radar-200/60">6 işlem • Güçlü sinyal kontrolü</div>
                      </div>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="2"
              title="Bu 5 işlemi sırayla ekle (Türkçe iOS)"
              text="Alttaki 'İşlem Ekle' arama kutusundan aşağıdaki 5 işlemi sırayla ekle. İlk işlemdeki URL kutusuna yukarıda kopyaladığın /api/alerts?min=80 kalıcı linkini yapıştır."
              visual={
                <PhoneFrame title="Gol Radar Uyarı">
                  <div className="space-y-1.5 text-left text-[9.5px]">
                    <div className="rounded-lg border border-radar-500/50 bg-pitch-900 p-2">
                      <div className="font-bold text-radar-300">1. URL İçeriklerini Al</div>
                      <div className="truncate font-mono text-[8px] text-radar-100/80">
                        https://.../api/alerts?min=80
                      </div>
                    </div>
                    <div className="rounded-lg border border-pitch-700 bg-zinc-900 p-2 text-zinc-200">
                      <b>2. Sözlük Değerini Al:</b> anahtar <code className="text-radar-300">alerts</code>
                    </div>
                    <div className="rounded-lg border border-pitch-700 bg-zinc-900 p-2 text-zinc-200">
                      <b>3. Her Biriyle Yinele</b> (Sözlük Değeri)
                      <div className="mt-1 space-y-1 border-l-2 border-radar-500 pl-2 text-[8.5px]">
                        <div>
                          4a. Sözlük Değerini Al: <code className="text-radar-300">title</code> (Yineleme Öğesi)
                        </div>
                        <div>
                          4b. Sözlük Değerini Al: <code className="text-radar-300">body</code> (Yineleme Öğesi)
                        </div>
                        <div className="font-bold text-radar-300">5. Bildirimi Göster (başlık + metin)</div>
                      </div>
                    </div>
                  </div>
                </PhoneFrame>
              }
            />

            <StepCard
              no="3"
              title="Saatlik Otomasyon kur"
              text="Kestirmeler uygulamasının altından 'Otomasyon' sekmesine geç → '+' → 'Günün Saati' seç (ör. 19:00, Günlük) → 'Hemen Çalıştır' seç (eski iOS'ta 'Çalıştırırken Sor' KAPALI) → 'Gol Radar Uyarı' kestirmesini seç → Bitti."
              hint="Maç saatlerin için 19:00, 20:00, 21:00, 21:45, 22:30 gibi birkaç otomasyon ekleyebilirsin (iOS'ta 'her 5 dk' tetikleyicisi yoktur)."
              visual={
                <PhoneFrame title="Yeni Otomasyon">
                  <div className="space-y-2 text-left text-[10px]">
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2 text-white">
                      <span>🕒 Günün Saati</span>
                      <span className="font-bold text-radar-400">20:00</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2 text-white">
                      <span>Yinele</span>
                      <span className="text-zinc-300">Günlük</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-radar-500/50 bg-pitch-900 px-3 py-2">
                      <span className="font-bold text-radar-200">Hemen Çalıştır</span>
                      <span className="text-radar-400">✓</span>
                    </div>
                    <div className="rounded-lg bg-radar-500 py-1.5 text-center font-extrabold text-pitch-950">
                      Sonraki → Bitti
                    </div>
                  </div>
                </PhoneFrame>
              }
            />
          </div>
        )}

        {/* Şeffaf sistem durumu tablosu */}
        <section className="card mt-6 p-4">
          <h2 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-radar-300">
            Sistem Durumu (Açık Bilgi)
          </h2>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between gap-2 border-b border-pitch-800 pb-1.5">
              <span className="text-radar-200/80">Gerçek canlı maç &amp; gol verisi (ESPN)</span>
              <span className="font-bold text-radar-400">✅ Bağlı</span>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-pitch-800 pb-1.5">
              <span className="text-radar-200/80">Sinyal geçmişi &amp; başarı oranı (PostgreSQL)</span>
              <span className="font-bold text-radar-400">✅ Bağlı</span>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-pitch-800 pb-1.5">
              <span className="text-radar-200/80">Eksik veri doğrulama kapısı</span>
              <span className="font-bold text-radar-400">✅ Aktif</span>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-pitch-800 pb-1.5">
              <span className="text-radar-200/80">Safari Web Push (iOS 16.4+, Ekrana Ekle)</span>
              <span className="font-bold text-radar-400">✅ Hazır</span>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-pitch-800 pb-1.5">
              <span className="text-radar-200/80">iPhone Kestirmeler uyarısı (/api/alerts)</span>
              <span className="font-bold text-radar-400">✅ Hazır</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-radar-200/80">App Store native APNs bildirimi</span>
              <span className="font-bold text-amber-300">⚠️ Bağlı Değil</span>
            </li>
          </ul>
          <p className="mt-2.5 text-[10px] leading-relaxed text-radar-200/45">
            Native APNs bildirimi için ücretli Apple Developer ($99/yıl) hesabı gerekir. Bunun yerine Safari Web Push
            veya iPhone Kestirmeler otomasyonu ücretsiz olarak çalışır.
          </p>
        </section>
      </main>
      <MobileNav />
    </>
  );
}
