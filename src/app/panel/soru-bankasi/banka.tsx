"use client";
import { Database, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BankFilters, noFilter, useBank } from "@/components/banka-sec";
import { QuestionCard } from "@/components/soru-karti";
import { QuestionEditor } from "@/components/soru-duzenle";
import { btn } from "@/components/btn";
import { Button, confirmBox, Empty, PageHead, Pager, Skeleton, toast } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
export function Bank({ ai, cost }: { ai: boolean; cost: number }) {
  const r = useRouter(), [f, setF] = useState(noFilter), [page, setPage] = useState(1), [k, setK] = useState(0), { d, load } = useBank(f, page, k), [sel, setSel] = useState<string[]>([]), [add, setAdd] = useState(false), [busy, setBusy] = useState(false), filtered = Object.values(f).some(Boolean);
  const del = async () => { if (!(await confirmBox(`${sel.length} soruyu sil`, "Sorular bankanızdan ve kullanıldıkları sınavlardan kalıcı olarak silinir."))) return; try { await call("/api/sorular/toplu", "POST", { islem: "sil", ids: sel }); setSel([]); setK(k + 1); toast("Sorular silindi."); } catch (e) { toast(msg(e), "kotu"); } };
  const exam = async () => { setBusy(true); try { r.push(`/panel/sinavlar/${(await call<{ id: string }>("/api/sinavlar", "POST", { title: "Yeni sınav", grade: +f.sinif || null, subject: f.ders || null, ids: sel })).id}`); } catch (e) { toast(msg(e), "kotu"); setBusy(false); } };
  return <><PageHead title="Soru bankam" action={<Button onClick={() => setAdd(true)}><Plus className="size-4" />Yeni soru</Button>}>{d ? `${d.total.toLocaleString("tr-TR")} soru${filtered ? " bulundu" : ""}` : "Sorularınız yükleniyor"}</PageHead><BankFilters full f={f} on={(p) => { setF({ ...f, ...p }); setPage(1); }} />
    {sel.length > 0 && <div className="sticky top-16 z-20 mt-4 flex animate-in flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 shadow-pop"><span className="mr-auto font-medium">{sel.length} soru seçildi</span><Button s="s" v="sade" onClick={() => setSel([])}>Seçimi kaldır</Button><Button s="s" v="tehlike" onClick={del}><Trash2 className="size-4" />Sil</Button><Button s="s" busy={busy} onClick={exam}>Sınav oluştur</Button></div>}
    <div className={`mt-4 grid items-start gap-4 transition-opacity xl:grid-cols-2 ${load && d ? "opacity-60" : ""}`}>{!d ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-52" />) : d.items.map((q) => <QuestionCard key={q.id} q={q} cost={cost} ai={ai} select={{ on: sel.includes(q.id), set: (v) => setSel(v ? [...sel, q.id] : sel.filter((x) => x !== q.id)) }} onChange={() => setK(k + 1)} />)}</div>
    {d && !d.items.length && <div className="kart"><Empty icon={<Database />} title={filtered ? "Bu filtrelerle soru yok" : "Bankanız henüz boş"} action={filtered ? <Button v="ikincil" onClick={() => setF(noFilter)}>Filtreleri temizle</Button> : <><Link href="/panel/soru-kirp" className={btn()}>PDF’ten soru kırp</Link><Button v="ikincil" onClick={() => setAdd(true)}>Elle soru yaz</Button></>}>{filtered ? "Filtreleri gevşetmeyi deneyin." : "PDF’ten çıkardığınız, yazdığınız ya da ürettiğiniz sorular burada toplanır."}</Empty></div>}{d && <Pager page={page} total={d.total} size={20} onPage={(p) => { setPage(p); scrollTo(0, 0); }} />}
    {add && <QuestionEditor onClose={() => setAdd(false)} onSaved={() => { setAdd(false); setK(k + 1); }} />}</>;
}
