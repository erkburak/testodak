"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field } from "@/components/ui";
export function CodeForm() {
  const r = useRouter(), [v, setV] = useState(""), [b, setB] = useState(false), c = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (c.length === 6) { setB(true); r.push(`/sinav/${c}`); } }}><Field label="Sınav kodu" hint="Öğretmeninizin verdiği 6 karakter"><input className="alan text-center font-head !text-2xl font-semibold tracking-[0.3em]" value={c} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus required /></Field><Button type="submit" s="l" className="w-full" busy={b} disabled={c.length !== 6}>Devam et</Button></form>;
}
