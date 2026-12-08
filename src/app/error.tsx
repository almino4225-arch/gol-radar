"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
      <div className="card w-full p-6">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/10 text-2xl">
          📡
        </div>
        <h1 className="text-lg font-extrabold text-radar-100">Geçici Bir Sorun Oluştu</h1>
        <p className="mt-2 text-xs leading-relaxed text-radar-200/70">
          Sayfa yüklenirken bağlantı kesildi veya veri alınamadı. Aşağıdaki düğmeyle tekrar deneyebilirsin.
        </p>
        {error?.message && (
          <p className="mt-3 rounded-lg border border-pitch-700 bg-pitch-950 px-3 py-2 text-[11px] text-radar-200/50">
            Detay: {error.message.slice(0, 120)}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            onClick={() => reset()}
            className="w-full rounded-full bg-radar-500 px-4 py-2.5 text-xs font-bold text-pitch-950 transition hover:bg-radar-400"
          >
            ⟳ Tekrar Dene
          </button>
          <Link
            href="/"
            className="w-full rounded-full border border-pitch-600 bg-pitch-900 px-4 py-2.5 text-xs font-semibold text-radar-300"
          >
            Ana Ekrana Dön
          </Link>
        </div>
      </div>
    </main>
  );
}
