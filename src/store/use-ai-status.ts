"use client";

import { useEffect, useState } from "react";
import type { AiStatus } from "@/lib/ai/status";
import { PREPARED_DEMO_MESSAGE } from "@/lib/ai/status";

const FALLBACK: AiStatus = {
  configured: false,
  provider: null,
  model: null,
  mode: "prepared-demo",
  message: PREPARED_DEMO_MESSAGE,
};

let cached: AiStatus | null = null;

/** Reads /api/ai/status once per page load. Falls back to prepared demo mode on any error. */
export function useAiStatus(): AiStatus & { loading: boolean } {
  const [status, setStatus] = useState<AiStatus | null>(cached);
  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    fetch("/api/ai/status")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: AiStatus) => {
        cached = data;
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        cached = FALLBACK;
        if (!cancelled) setStatus(FALLBACK);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { ...(status ?? FALLBACK), loading: status === null };
}
