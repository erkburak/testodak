"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, confirmBox, Dialog, Empty, Field, Note, Toggle } from "@/components/ui";
import { HIZMETLER, izinOner, kodCoz, YERLER, type SiteKodu, type Yer } from "@/lib/site-kodlari";
import { useAct } from "./islemler";
const BOS: SiteKodu = { id: "", ad: "", kod: "", yer: "hepsi", izin: false, acik: true };
export function KodYonetimi({ liste }: { liste: SiteKodu[] }) {
  const { act, busy } = useAct(), [v, setV] = useState<SiteKodu | null>(null), [dokundu, setDokundu] = useState(false), c = kodCoz(v?.kod ?? "");
  const ac = (k: SiteKodu) => { setV(k); setDokundu(!!k.id); }, set = (p: Partial<SiteKodu>) => setV((x) => x && { ...x, ...p });
  const yapistir = (kod: string) => { const y = kodCoz(kod); set({ kod, ...(!dokundu && !y.hata ? { izin: izinOner(y) } : {}), ...(!v?.ad && y.hizmetler[0] ? { ad: y.hizmetler[0] } : {}) }); };
  const kaydet = async (k: SiteKodu, ok?: string) => { const { id, ...x } = k; return act({ islem: "kod.kaydet", id: id || null, ...x }, ok); };
  return <div className="space-y-5"><div className="flex flex-wrap items-center gap-3"><p className="mr-auto max-w-2xl text-soft">Canlı destek, reklam ve ölçüm kodlarını buradan ekleyin. Kaydettiğiniz an sitede çalışır.</p><Button onClick={() => ac(BOS)}><Plus className="size-4" />Kod ekle</Button></div>
    {liste.length ? <ul className="space-y-3">{liste.map((k) => <li key={k.id} className="kart flex flex-wrap items-center gap-3 p-5"><div className="mr-auto min-w-0"><h2 className="text-lg font-semibold">{k.ad}</h2><div className="mt-1 flex flex-wrap gap-1.5"><Badge t={k.acik ? "iyi" : "notr"}>{k.acik ? "Çalışıyor" : "Kapalı"}</Badge><Badge>{YERLER[k.yer]}</Badge><Badge>{k.izin ? "Çerez izni bekler" : "İzin beklemez"}</Badge></div></div><Button s="s" v="ikincil" onClick={() => ac(k)}>Düzenle</Button><Button s="s" v="ikincil" busy={busy} onClick={() => void kaydet({ ...k, acik: !k.acik }, k.acik ? "Kod kapatıldı." : "Kod açıldı.")}>{k.acik ? "Kapat" : "Aç"}</Button><Button s="s" v="tehlike" busy={busy} onClick={async () => { if (await confirmBox("Kodu sil", `${k.ad} kodu siteden kalkar.`)) void act({ islem: "kod.sil", id: k.id }, "Kod silindi."); }}>Sil</Button></li>)}</ul> : <Empty title="Henüz kod yok">Hizmetin size verdiği kodu olduğu gibi yapıştırmanız yeterli.</Empty>}
    <p className="text-sm text-soft">Çalışan hizmetler: {HIZMETLER.map((h) => h.ad).join(", ")}. Site doğrulama (meta) etiketleri de eklenebilir. API anahtarlarınız güvende kalsın diye hiçbir kod yönetim panelinde çalışmaz.</p>
    <Dialog open={!!v} onClose={() => setV(null)} title={v?.id ? "Kodu düzenle" : "Kod ekle"} wide footer={<><Button v="ikincil" onClick={() => setV(null)}>Vazgeç</Button><Button busy={busy} disabled={!v?.ad.trim() || !!c.hata} onClick={async () => { if (v && await kaydet(v, "Kod kaydedildi.")) setV(null); }}>Kaydet</Button></>}>{v && <div className="space-y-4">
      <Field label="Kod" error={v.kod.trim() ? c.hata : undefined} hint={c.hizmetler.length ? `Tanındı: ${c.hizmetler.join(", ")}` : "Hizmetin verdiği kodu olduğu gibi yapıştırın."}><textarea rows={9} spellCheck={false} autoComplete="off" maxLength={20000} className="alan font-mono text-[13px]" value={v.kod} onChange={(e) => yapistir(e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Ad"><input className="alan" maxLength={60} value={v.ad} onChange={(e) => set({ ad: e.target.value })} /></Field><Field label="Nerede çalışsın?"><select className="alan" value={v.yer} onChange={(e) => set({ yer: e.target.value as Yer })}>{Object.entries(YERLER).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></Field></div>
      <Toggle checked={v.izin} onChange={(izin) => { setDokundu(true); set({ izin }); }} label="Çerez izni beklesin" hint="Açıksa kod, ziyaretçi “Kabul et” deyince çalışır. Kapalıysa hemen çalışır." />
      {!v.izin && !c.hata && izinOner(c) && <Note t="uyari">Bu bir reklam ya da ölçüm kodu. KVKK bu çerezler için ziyaretçinin iznini ister; açık bırakmanızı öneririz.</Note>}</div>}</Dialog></div>;
}
