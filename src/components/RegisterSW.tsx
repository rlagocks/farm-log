"use client";
import { useEffect } from "react";

// 배포된 앱에서만 서비스 워커 등록 (개발 중에는 캐시 때문에 헷갈리지 않게 끔)
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
