"use client";

import { useCallback, useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

type State = "unknown" | "unsupported" | "idle" | "subscribed" | "denied" | "busy";

export function NotificationToggle() {
  const [state, setState] = useState<State>("unknown");
  const [endpoint, setEndpoint] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    navigator.serviceWorker.ready
      .then(async (reg) => {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          setEndpoint(sub.endpoint);
          setState("subscribed");
        } else if (Notification.permission === "denied") {
          setState("denied");
        } else {
          setState("idle");
        }
      })
      .catch(() => setState("idle"));
  }, []);

  const enable = useCallback(async () => {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState("denied");
        return;
      }
      const keyRes = await fetch("/api/push/public-key");
      const { publicKey } = (await keyRes.json()) as { publicKey: string };
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON();
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
          userAgent: navigator.userAgent,
        }),
      });
      setEndpoint(json.endpoint ?? null);
      setState("subscribed");
    } catch (e) {
      console.error(e);
      setState("idle");
    }
  }, []);

  const disable = useCallback(async () => {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (endpoint) {
          await fetch(`/api/push/subscribe?endpoint=${encodeURIComponent(endpoint)}`, { method: "DELETE" });
        }
        await sub.unsubscribe();
      }
      setEndpoint(null);
      setState("idle");
    } catch {
      setState("idle");
    }
  }, [endpoint]);

  if (state === "unsupported") {
    return (
      <span className="rounded-full border border-pitch-600 bg-pitch-900 px-3 py-1.5 text-xs text-radar-300/70">
        Bildirim bu tarayıcıda desteklenmiyor
      </span>
    );
  }

  return (
    <button
      onClick={state === "subscribed" ? disable : enable}
      disabled={state === "busy"}
      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        state === "subscribed"
          ? "border-radar-500/60 bg-radar-500/15 text-radar-300"
          : state === "denied"
            ? "border-red-900/60 bg-red-950/40 text-red-300"
            : "border-pitch-600 bg-pitch-900 text-radar-300 hover:border-radar-600"
      }`}
    >
      {state === "busy" && "…"}
      {state === "subscribed" && "🔔 Bildirimler Açık"}
      {state === "denied" && "🔕 İzin engellendi"}
      {(state === "idle" || state === "unknown") && "🔔 Bildirimleri Aç"}
    </button>
  );
}
