"use client";
import { ArrowLeft, FilePenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BilgiAlanlari, sablonAyari, SablonSec, type Bilgi } from "@/components/not/tasarim";
import { Button, toast } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
import { oku, sil, yaz } from "@/lib/kirp/depo";
import { tasarimSema, yeniBlok, type Blok } from "@/lib/not/model";
import { bloklara, type Oge } from "@/lib/not/parca";
import { NotMasasi } from "./masa";
const BOS: Bilgi = { title: "", subject: null, grade: null, topic: null };
/** Yeni ders notu: sayfadan işaretle, bilgileri ve şablonu seç, editörde bitir. */
export function YeniNot({ uid, kurum, ogretmen, children }: { uid: string; kurum: string; ogretmen: string; children: ReactNode }) {
  const router = useRouter(), P = `${uid}:not-parca`, D = `${uid}:not-dosya`, B = `${uid}:not-bilgi`, ilkT = useMemo(() => tasarimSema.parse({ ...sablonAyari("modern"), kurum: kurum.slice(0, 160), ogretmen: ogretmen.slice(0, 120) }), [kurum, ogretmen]);
  const [ogeler, setOgeler] = useState<Oge[] | null>(null), [bilgi, setBilgi] = useState<Bilgi>(BOS), [tasarim, setTasarim] = useState(ilkT), [kayit, setKayit] = useState("");
  useEffect(() => { void oku<{ bilgi: Bilgi; tasarim: unknown }>(B).then((t) => { const s = t && tasarimSema.safeParse(t.tasarim); if (t && s?.success) { setBilgi(t.bilgi); setTasarim(s.data); } }); void sil(`${uid}:ders-notu`); }, [B, uid]);
  useEffect(() => { if (ogeler) void yaz(B, { bilgi, tasarim }); }, [ogeler, bilgi, tasarim, B]);
  const devam = (l: Oge[]) => { setBilgi((b) => (b.title ? b : { ...b, title: l.find((x) => x.t === "baslik" && x.metin.trim())?.t === "baslik" ? (l.find((x) => x.t === "baslik" && x.metin.trim()) as { metin: string }).metin.trim().slice(0, 200) : "" })); setOgeler(l); window.scrollTo(0, 0); };
  const olustur = async () => { if (!ogeler) return; if (!bilgi.title.trim()) { toast("Ders notunun başlığını yazın.", "kotu"); return; } setKayit("Kaydediliyor"); try {
    const bloklar: Blok[] = ogeler.length ? await bloklara(ogeler, setKayit) : [{ ...yeniBlok("baslik"), metin: "İlk başlık" } as Blok, { ...yeniBlok("paragraf"), metin: "Metninizi buraya yazın." } as Blok];
    const r = await call<{ id: string }>("/api/ders-notu", "POST", { ...bilgi, title: bilgi.title.trim(), doc: { tasarim, bloklar } }); if (ogeler.length) { /* Editörde "parça ekle" denince aynı dosyalar açılır */ const f = await oku(D); if (f) await yaz(`${uid}:not-son`, f); await Promise.all([sil(P), sil(D)]); } await sil(B); router.push(`/panel/ders-notu/${r.id}`);
  } catch (e) { toast(msg(e), "kotu"); setKayit(""); } };
  return <><NotMasasi anahtar={P} dosyaAnahtari={D} baslik="Ders notu hazırla" dugme="Devam et" onDevam={devam} gizli={!!ogeler} bos={(birak) => <><div className="mx-auto mb-7 max-w-2xl text-center"><h1 className="text-[28px] font-semibold sm:text-[38px]">Ders Notlarını Profesyonelce Hazırla</h1><p className="mt-3 text-[17px] text-soft">PDF veya görsellerini aç, notta istediğin yerleri işaretle. Güzel tasarımlı ders notun hazır olsun.</p></div><div className="mx-auto max-w-3xl">{birak}<p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 text-[15px] text-soft">Dosyan yok mu?<Button v="sade" onClick={() => setOgeler([])}><FilePenLine className="size-4" />Boş notla başla</Button></p></div>{children}</>} />
    {ogeler && <><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><Button v="ikincil" disabled={!!kayit} onClick={() => setOgeler(null)}><ArrowLeft className="size-4" />Geri</Button><Button busy={!!kayit} onClick={() => void olustur()}>{kayit || "Ders notunu oluştur"}</Button></div>
      <h1 className="mb-4 text-2xl font-semibold">Bilgileri yazın, tasarımı seçin</h1><div className="kart mb-7 grid gap-4 p-5 sm:grid-cols-2"><BilgiAlanlari v={bilgi} on={(p) => setBilgi((x) => ({ ...x, ...p }))} /></div><h2 className="mb-3 text-lg font-semibold">Tasarım şablonu</h2><SablonSec v={tasarim} on={(p) => setTasarim((t) => ({ ...t, ...p }))} /></>}</>;
}
