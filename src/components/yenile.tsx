"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export function AutoRefresh({ on, ms = 4000 }: { on: boolean; ms?: number }) { const r = useRouter(); useEffect(() => { if (!on) return; const t = setInterval(() => r.refresh(), ms); return () => clearInterval(t); }, [on, ms, r]); return null; }
