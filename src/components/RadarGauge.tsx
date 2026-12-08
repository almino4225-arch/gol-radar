import { clamp } from "@/lib/format";

// Siyah-yeşil radar kadranı. strength null ise veri yok durumu gösterilir.
export function RadarGauge({
  strength,
  size = 96,
  showLabel = true,
}: {
  strength: number | null;
  size?: number;
  showLabel?: boolean;
}) {
  const s = strength == null ? 0 : clamp(strength, 0, 100);
  const r = 44;
  const c = 2 * Math.PI * r;
  const sweep = 0.75 * c; // 270 derece
  const f = s / 100;
  const angle = (135 + 270 * f) * (Math.PI / 180);
  const nx = 60 + 36 * Math.cos(angle);
  const ny = 60 + 36 * Math.sin(angle);
  const strong = strength != null && strength >= 80;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* dönen radar süpürme efekti */}
      <div
        className="animate-sweep pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, rgba(74,222,128,0.28) 35deg, transparent 75deg)",
          WebkitMask: "radial-gradient(circle, transparent 34%, black 35%)",
          mask: "radial-gradient(circle, transparent 34%, black 35%)",
        }}
      />
      <svg viewBox="0 0 120 120" width={size} height={size} className={strong ? "glow-strong" : ""}>
        <circle cx="60" cy="60" r="54" fill="rgba(2,6,2,0.85)" stroke="rgba(34,197,94,0.25)" strokeWidth="1" />
        <circle cx="60" cy="60" r="44" fill="none" stroke="rgba(34,197,94,0.15)" strokeWidth="1" />
        <circle cx="60" cy="60" r="30" fill="none" stroke="rgba(34,197,94,0.12)" strokeWidth="1" />
        <line x1="60" y1="60" x2="60" y2="10" stroke="rgba(34,197,94,0.12)" strokeWidth="1" />
        <line x1="60" y1="60" x2="110" y2="60" stroke="rgba(34,197,94,0.12)" strokeWidth="1" />
        <line x1="60" y1="60" x2="60" y2="110" stroke="rgba(34,197,94,0.12)" strokeWidth="1" />
        <line x1="60" y1="60" x2="10" y2="60" stroke="rgba(34,197,94,0.12)" strokeWidth="1" />
        {/* kadran arkası */}
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="rgba(34,197,94,0.15)"
          strokeWidth="7"
          strokeDasharray={`${sweep} ${c}`}
          strokeLinecap="round"
          transform="rotate(135 60 60)"
        />
        {/* doluluk */}
        {strength != null && (
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={strong ? "#4ade80" : "#22c55e"}
            strokeWidth="7"
            strokeDasharray={`${f * sweep} ${c}`}
            strokeLinecap="round"
            transform="rotate(135 60 60)"
          />
        )}
        {/* ibre */}
        {strength != null && (
          <line x1="60" y1="60" x2={nx} y2={ny} stroke="#bbf7d0" strokeWidth="2" strokeLinecap="round" />
        )}
        <circle cx="60" cy="60" r="4" fill="#4ade80" />
        <text
          x="60"
          y={showLabel ? 84 : 64}
          textAnchor="middle"
          fill={strong ? "#bbf7d0" : "#86efac"}
          fontSize={strength == null ? 11 : 17}
          fontWeight={700}
          className="tabular"
        >
          {strength == null ? "—" : `${s}`}
        </text>
        {showLabel && strength != null && (
          <text x="60" y="96" textAnchor="middle" fill="rgba(134,239,172,0.6)" fontSize="7.5" letterSpacing="1">
            GÜÇ /100
          </text>
        )}
      </svg>
    </div>
  );
}
