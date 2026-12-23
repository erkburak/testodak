"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, msg } from "@/lib/istemci";
import { Button, Note, toast } from "./ui";
export function GuestClaim() {
  const [name, setName] = useState<string | null>(null), [busy, setBusy] = useState(false), r = useRouter();
  useEffect(() => { fetch("/api/misafir").then((x) => x.json()).then((g) => { if (g.status && !["yok", "basarisiz"].includes(g.status) && !g.claimed) setName(g.name ?? "Deneme belgeniz"); }, () => {}); }, []);
  if (!name) return null;
  const go = async () => { setBusy(true); try { const x = await call<{ id: string }>("/api/misafir/aktar", "POST"); r.push(`/panel/pdf/${x.id}`); } catch (e) { toast(msg(e), "kotu"); setName(null); } finally { setBusy(false); } };
  return <Note t="iyi" className="mb-6"><div className="flex flex-wrap items-center gap-x-4 gap-y-2"><span>Kayıt olmadan denediğiniz <strong>{name}</strong> hazır bekliyor.</span><Button s="s" busy={busy} onClick={go}>Hesabıma aktar</Button></div></Note>;
}
