"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Radar", icon: "⚽" },
  { href: "/signals", label: "Sinyaller", icon: "📡" },
  { href: "/kurulum", label: "Kurulum", icon: "📱" },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Alt menü"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-pitch-700/80 bg-pitch-950/95 backdrop-blur sm:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" || pathname.startsWith("/match") : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                active ? "text-radar-400" : "text-radar-200/50"
              }`}
            >
              <span className="text-base leading-none">{t.icon}</span>
              <span>{t.label}</span>
              {active && <span className="mt-0.5 h-0.5 w-6 rounded-full bg-radar-400" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
