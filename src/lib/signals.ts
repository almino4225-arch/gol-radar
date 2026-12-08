import type {
  ComputedSignal,
  MatchStatsPair,
  NormalizedMatch,
  StandingEntry,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Sinyal motoru.
// KURAL: Eksik veya doğrulanmamış veri ile asla tahmin üretilmez.
// ---------------------------------------------------------------------------

const poisson = (lambda: number, k: number): number => {
  // P(X = k)
  let term = Math.exp(-lambda);
  let sum = term;
  for (let i = 1; i <= k; i++) {
    term *= lambda / i;
    sum += term;
  }
  return sum;
};

const pAtLeast = (lambda: number, k: number): number => 1 - poisson(lambda, k - 1);

// --- Canlı maç veri doğrulama kapısı -----------------------------------------
export function validateLiveStats(
  m: Pick<NormalizedMatch, "status" | "minute" | "stats">,
): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (m.status !== "live" && m.status !== "halftime") missing.push("maç canlı değil");
  if (m.minute == null || m.minute <= 0) missing.push("dakika verisi yok");
  const s = m.stats;
  if (!s) {
    missing.push("takım istatistikleri yok");
  } else {
    for (const side of ["home", "away"] as const) {
      const t = s[side];
      if (t.shots == null) missing.push(`${side === "home" ? "ev" : "dep"} şut yok`);
      if (t.shotsOnTarget == null) missing.push(`${side === "home" ? "ev" : "dep"} isabetli şut yok`);
      if (t.possession == null) missing.push(`${side === "home" ? "ev" : "dep"} topla oy yok`);
    }
  }
  return { ok: missing.length === 0, missing };
}

// xG yoksa istatistiklerden tahmini xG üret (doğrulanmış alanlardan türetilir)
function estimatedXg(t: { shots: number | null; shotsOnTarget: number | null; corners: number | null }): number {
  const sot = t.shotsOnTarget ?? 0;
  const shots = t.shots ?? sot;
  const offTarget = Math.max(0, shots - sot);
  const corners = t.corners ?? 0;
  return sot * 0.32 + offTarget * 0.06 + corners * 0.015;
}

// --- Canlı sinyal ------------------------------------------------------------
export function computeLiveSignal(m: NormalizedMatch): ComputedSignal | null {
  const check = validateLiveStats(m);
  if (!check.ok) return null; // eksik veri -> sinyal yok
  const s = m.stats!;
  const minute = Math.min(Math.max(m.minute ?? 45, 1), 120);
  const xgHome = s.home.xg ?? estimatedXg(s.home);
  const xgAway = s.away.xg ?? estimatedXg(s.away);
  const xgTotal = xgHome + xgAway;

  const remaining = Math.max(95 - minute, 0); // kabaca 90 dk + ek süre
  const ratePer90 = minute > 0 ? (xgTotal / minute) * 90 : xgTotal;
  const projRemaining = minute > 0 ? (xgTotal / minute) * remaining : xgTotal * 0.5;

  // Tempo / baskı: isabetli şut farkı ve şut farkı
  const sotDiff = Math.abs((s.home.shotsOnTarget ?? 0) - (s.away.shotsOnTarget ?? 0));
  const shotDiff = Math.abs((s.home.shots ?? 0) - (s.away.shots ?? 0));
  const danger = Math.min(1, sotDiff / 6 + shotDiff / 12);

  // Geri kalan sürede en az 1 gol olasılığı (Poisson)
  const pGoal = 1 - Math.exp(-Math.max(0, projRemaining));

  // Skor baskısı: geride olan ve son dakikalarda hücuma kalkar
  let pressureBonus = 0;
  if (minute >= 60) {
    const losingHome = m.homeScore < m.awayScore;
    const losingAway = m.awayScore < m.homeScore;
    if (losingHome) pressureBonus += (s.home.xg ?? estimatedXg(s.home)) * 0.15;
    if (losingAway) pressureBonus += (s.away.xg ?? estimatedXg(s.away)) * 0.15;
  }
  const pAdjusted = 1 - Math.exp(-Math.max(0, projRemaining + pressureBonus));

  const strength = Math.round(
    Math.min(
      100,
      Math.max(0, 100 * (0.45 * pAdjusted + 0.35 * Math.min(1, ratePer90 / 3.2) + 0.2 * danger)),
    ),
  );

  const reasons: string[] = [];
  if (s.home.xg != null || s.away.xg != null)
    reasons.push(`Toplam xG: ${xgTotal.toFixed(2)} (ev ${xgHome.toFixed(2)} / dep ${xgAway.toFixed(2)})`);
  else reasons.push(`Tahmini xG: ${xgTotal.toFixed(2)} (şut/isabetten türetildi)`);
  reasons.push(`90 dk temposu: ${ratePer90.toFixed(2)} xG`);
  reasons.push(`Kalan sürede gol olasılığı: %${Math.round(pAdjusted * 100)}`);
  if (sotDiff >= 3) reasons.push(`İsabetli şut farkı: ${sotDiff}`);
  if (pressureBonus > 0) reasons.push("Geride olan taraf son dakikalarda baskı kuruyor");

  return {
    kind: "live",
    label: "Canlı: Gol Bekleniyor",
    target: { type: "goal" },
    strength,
    probability: pAdjusted,
    reasons,
    dataComplete: true,
    signalMinute: minute,
  };
}

// --- Maç öncesi sinyal -------------------------------------------------------
export function computePreSignal(
  m: NormalizedMatch,
  standings: StandingEntry[],
): ComputedSignal | null {
  // VERİ TAMLIĞI KAPISI: her iki takımın da en az 3 maçı ve gol istatistiği şart.
  if (standings.length < 4) return null;
  const home = standings.find((x) => x.teamId === m.homeId || x.name === m.homeTeam);
  const away = standings.find((x) => x.teamId === m.awayId || x.name === m.awayTeam);
  if (!home || !away) return null;
  if (home.games < 3 || away.games < 3) return null;

  const totalGames = standings.reduce((a, b) => a + b.games, 0);
  const totalGf = standings.reduce((a, b) => a + b.gf, 0);
  if (totalGames <= 0 || totalGf <= 0) return null;
  const avgTeamGoals = totalGf / totalGames; // lig ortalama takım golü

  const homeAttack = home.gf / home.games;
  const homeDefense = home.ga / home.games;
  const awayAttack = away.gf / away.games;
  const awayDefense = away.ga / away.games;

  const expHome = (homeAttack * awayDefense) / avgTeamGoals * 1.08; // ev avantajı
  const expAway = (awayAttack * homeDefense) / avgTeamGoals * 0.92;
  const lambda = Math.max(0.2, expHome + expAway);

  const pOver25 = pAtLeast(lambda, 3); // 2.5 üstü gol
  const pBtts = (1 - Math.exp(-expHome)) * (1 - Math.exp(-expAway));

  const useBtts = pBtts > pOver25 && pBtts > 0.55;
  const strength = Math.round(100 * Math.max(pOver25, pBtts * 0.95));
  const prob = useBtts ? pBtts : pOver25;

  const reasons: string[] = [
    `Lig ortalaması takım başına ${avgTeamGoals.toFixed(2)} gol`,
    `${m.homeAbbr}: maç başı ${homeAttack.toFixed(2)} gol, sofrada ${homeDefense.toFixed(2)} gol yiyor (${home.games} maç)`,
    `${m.awayAbbr}: maç başı ${awayAttack.toFixed(2)} gol, sofrada ${awayDefense.toFixed(2)} gol yiyor (${away.games} maç)`,
    `Model xG: ev ${expHome.toFixed(2)} / dep ${expAway.toFixed(2)} (toplam ${lambda.toFixed(2)})`,
    useBtts
      ? `Karşılıklı gol olasılığı: %${Math.round(pBtts * 100)}`
      : `2.5 üstü gol olasılığı: %${Math.round(pOver25 * 100)}`,
  ];

  return {
    kind: "pre",
    label: useBtts ? "Maç Öncesi: Karşılıklı Gol Bekleniyor" : "Maç Öncesi: Yüksek Gol Beklentisi (2.5+)",
    target: useBtts ? { type: "btts" } : { type: "over", line: 3 },
    strength,
    probability: prob,
    reasons,
    dataComplete: true,
    signalMinute: null,
  };
}

// --- Doğrulama ---------------------------------------------------------------
export function evaluateSignal(
  sig: { kind: string; target: unknown; scoreAtSignal: { h: number; a: number } | null },
  match: Pick<NormalizedMatch, "homeScore" | "awayScore">,
): { success: boolean; outcome: string } {
  const target = sig.target as { type: string; line?: number } | null;
  const total = match.homeScore + match.awayScore;
  if (sig.kind === "pre") {
    if (target?.type === "btts") {
      const ok = match.homeScore > 0 && match.awayScore > 0;
      return { success: ok, outcome: ok ? "Karşılıklı gol geldi ✅" : "Karşılıklı gol gelmedi ❌" };
    }
    const line = target?.line ?? 3;
    const ok = total >= line;
    return { success: ok, outcome: ok ? `${total} gol ile doğrulandı ✅` : `Sadece ${total} gol çıktı ❌` };
  }
  // canlı sinyal: sinyal anındaki skor değişti mi?
  const before = sig.scoreAtSignal ? sig.scoreAtSignal.h + sig.scoreAtSignal.a : 0;
  const ok = total > before;
  return { success: ok, outcome: ok ? "Sinyal sonrası gol geldi ✅" : "Sinyal sonrası gol gelmedi ❌" };
}

export function strengthLabel(s: number): string {
  if (s >= 85) return "Çok güçlü";
  if (s >= 75) return "Güçlü";
  if (s >= 65) return "Orta-güçlü";
  return "Zayıf";
}

export type { MatchStatsPair };
