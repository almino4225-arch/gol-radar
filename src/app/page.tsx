import Link from "next/link";
import { Dashboard } from "@/components/Dashboard";
import { NotificationToggle } from "@/components/NotificationToggle";
import { MobileNav } from "@/components/MobileNav";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <>
      <main className="mx-auto min-h-screen max-w-6xl px-3 pb-24 pt-3 sm:px-6 sm:pb-16">
        <header className="sticky top-0 z-20 -mx-3 mb-4 border-b border-pitch-700/60 bg-pitch-950/90 px-3 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-radar-500/50 bg-pitch-900">
                <span
                  className="animate-sweep absolute inset-0 rounded-full"
                  style={{
                    background:
                      "conic-gradient(from 0deg, transparent 0deg, rgba(74,222,128,0.5) 40deg, transparent 80deg)",
                  }}
                />
                <span className="relative text-lg">⚽</span>
              </span>
              <span>
                <span className="block text-base font-extrabold tracking-widest text-radar-400 sm:text-lg">
                  GOL RADAR
                </span>
                <span className="block text-[10px] text-radar-200/50">canlı erken gol uyarı sistemi</span>
              </span>
            </Link>
            <nav className="ml-auto flex items-center gap-2">
              <Link
                href="/signals"
                className="hidden rounded-full border border-pitch-600 bg-pitch-900 px-3.5 py-1.5 text-xs font-semibold text-radar-300 hover:border-radar-600 sm:inline-block"
              >
                📡 Sinyaller &amp; Geçmiş
              </Link>
              <Link
                href="/kurulum"
                className="hidden rounded-full border border-pitch-600 bg-pitch-900 px-3.5 py-1.5 text-xs font-semibold text-radar-300 hover:border-radar-600 sm:inline-block"
              >
                📱 Kurulum
              </Link>
              <NotificationToggle />
            </nav>
          </div>
        </header>
        <Dashboard />
      </main>
      <MobileNav />
    </>
  );
}
