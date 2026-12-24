"use client";
import { Copy, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeleteButton } from "@/components/sil";
import { IconButton, toast } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
export function NotIslemleri({ id }: { id: string }) {
  const r = useRouter(), [b, setB] = useState(false);
  return <><a href={`/api/ders-notu/${id}/pdf?indir=1`} title="PDF indir" aria-label="PDF indir" className="inline-grid size-9 shrink-0 place-items-center rounded-[10px] text-soft hover:bg-ink/5 hover:text-ink"><Download className="size-[18px]" /></a><IconButton label="Kopyasını oluştur" disabled={b} onClick={async () => { setB(true); try { await call(`/api/ders-notu/${id}/kopya`, "POST", {}); toast("Kopyası oluşturuldu."); r.refresh(); } catch (e) { toast(msg(e), "kotu"); } finally { setB(false); } }}><Copy /></IconButton><DeleteButton url={`/api/ders-notu/${id}`} title="Ders notunu sil" text="Ders notu ve içindeki görseller kalıcı olarak silinir." /></>;
}
