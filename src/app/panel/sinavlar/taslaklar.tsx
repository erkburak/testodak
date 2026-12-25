"use client";
import { useEffect } from "react";
import { anahtarlar, sil } from "@/lib/kirp/depo";
/** Silinen taslağın bu tarayıcıda kalan PDF kopyasını da kaldırır. */
export function TaslakTemizle({ uid, ids }: { uid: string; ids: string[] }) { const l = ids.join(); useEffect(() => { const on = `${uid}:taslak:`; void anahtarlar().then((k) => k?.forEach((x) => { if (x.startsWith(on) && !l.includes(x.slice(on.length))) void sil(x); })); }, [uid, l]); return null; }
