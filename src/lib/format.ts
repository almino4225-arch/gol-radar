export function statusLabelTr(status: string, minute?: number | null, displayClock?: string | null): string {
  switch (status) {
    case "live":
      return `${minute ?? "?"}'`;
    case "halftime":
      return "Devre arası";
    case "finished":
      return "Maç bitti";
    default:
      return displayClock && displayClock !== "0'" ? displayClock : "Yakında";
  }
}

export function fmtDateTime(d: Date | string | null): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtTimeAgo(d: Date | string | null): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = Date.now() - date.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m} dk önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.floor(h / 24)} gün önce`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
