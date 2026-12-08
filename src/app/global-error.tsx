"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="tr">
      <body className="flex min-h-screen items-center justify-center bg-[#020602] px-5 text-center text-[#bbf7d0] antialiased">
        <div className="w-full max-w-md rounded-2xl border border-green-500/25 bg-[#04140a] p-6">
          <div className="mb-3 text-3xl">📡</div>
          <h1 className="text-lg font-bold text-green-100">Gol Radar Yeniden Başlatılıyor</h1>
          <p className="mt-2 text-xs leading-relaxed text-green-200/70">
            Sunucu yanıt vermedi. Sayfayı yenilemek için aşağıdaki düğmeye dokun.
          </p>
          <button
            onClick={() => reset()}
            className="mt-5 w-full rounded-full bg-green-500 px-4 py-2.5 text-xs font-bold text-black"
          >
            ⟳ Sayfayı Yenile
          </button>
        </div>
      </body>
    </html>
  );
}
