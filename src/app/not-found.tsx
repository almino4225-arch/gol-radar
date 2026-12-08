import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
      <div className="card w-full p-6">
        <div className="mb-3 text-3xl">⚽</div>
        <h1 className="text-lg font-extrabold text-radar-100">Sayfa Bulunamadı</h1>
        <p className="mt-2 text-xs leading-relaxed text-radar-200/70">
          Açmaya çalıştığın adres eski veya hatalı olabilir. Aşağıdan canlı radara veya resimli kurulum rehberine
          geçebilirsin.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link
            href="/"
            className="w-full rounded-full bg-radar-500 px-4 py-2.5 text-xs font-bold text-pitch-950"
          >
            Canlı Radara Git
          </Link>
          <Link
            href="/kurulum"
            className="w-full rounded-full border border-pitch-600 bg-pitch-900 px-4 py-2.5 text-xs font-semibold text-radar-300"
          >
            ❓ Resimli Kurulum Rehberi
          </Link>
        </div>
      </div>
    </main>
  );
}
