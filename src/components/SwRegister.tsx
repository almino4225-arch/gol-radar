"use client";

import { useEffect } from "react";

// Service worker'ı kaydeder (iPhone Safari'de Web Push için zorunlu).
export function SwRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sessizce geç — bildirimler olmadan da uygulama çalışır.
    });
  }, []);
  return null;
}
