import { getSetting, getThresholds, setSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const [thresholds, tickMetaRaw, lastTick] = await Promise.all([
    getThresholds(),
    getSetting("tick_meta"),
    getSetting("last_tick_ms"),
  ]);
  let tickMeta: Record<string, unknown> | null = null;
  try {
    tickMeta = tickMetaRaw ? JSON.parse(tickMetaRaw) : null;
  } catch {
    tickMeta = null;
  }
  return Response.json({
    notifyThreshold: thresholds.notifyThreshold,
    signalMin: thresholds.signalMin,
    lastTickAt: lastTick ? new Date(Number(lastTick)).toISOString() : null,
    tickMeta,
  });
}

export async function PUT(req: Request) {
  let body: { notifyThreshold?: number; signalMin?: number };
  try {
    body = (await req.json()) as { notifyThreshold?: number; signalMin?: number };
  } catch {
    return Response.json({ ok: false, error: "Geçersiz gövde" }, { status: 400 });
  }
  if (body.notifyThreshold != null) {
    const v = Math.min(100, Math.max(50, Math.round(body.notifyThreshold)));
    await setSetting("notify_threshold", String(v));
  }
  if (body.signalMin != null) {
    const v = Math.min(95, Math.max(30, Math.round(body.signalMin)));
    await setSetting("signal_min", String(v));
  }
  const thresholds = await getThresholds();
  return Response.json({ ok: true, ...thresholds });
}
