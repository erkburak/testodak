import { ISTANBUL } from "../soru";
import { NO_CLASS, who, type Report } from "./hesap";
import type { ReportHead } from "./veri";
import { xlsx, type Cell } from "./xlsx";
const day = (d: string) => ISTANBUL(d, { day: "2-digit", month: "2-digit", year: "numeric" });
export function reportXlsx(h: ReportHead, r: Report, cls: string | null) {
  const p = (n: number | null): Cell => ({ p: n }), g = (n: string, l: Report["topics"]) => ({ name: n, head: [n === "Konular" ? "Konu" : "Kazanım", "Soru sayısı", "Başarı"], rows: l.map((x): Cell[] => [x.name, x.items, p(x.pct)]) });
  return xlsx([
    { name: "Özet", head: ["Bilgi", "Değer"], rows: [["Sınav", h.title], ["Ders", h.subject], ["Sınıf", cls ?? "Hepsi"], ["Sonuç sayısı", r.rows.length], ["Değerlendirmesi süren", r.waiting], ["Ortalama", p(r.avg)], ["Ortanca", p(r.median)], ["En yüksek", p(r.best)], ["En düşük", p(r.worst)], ...r.bins.map((b): Cell[] => [`${b.label} arası öğrenci`, b.n]), ...r.classes.map((c): Cell[] => [`${c.name} ortalaması`, p(c.pct)])] },
    { name: "Öğrenciler", head: ["Sıra", "Ad soyad", "Numara", "Sınıf", "Puan", "Tam puan", "Başarı", "Doğru", "Yanlış", "Kısmi", "Boş", "Değerlendirilecek", "Kaynak", "Tarih"], rows: r.rows.map((s) => [s.rank, s.name, s.no, s.cls ?? NO_CLASS, s.score, s.max, p(s.pct), s.correct, s.wrong, s.partial, s.blank, s.pending, s.src === "online" ? "Online" : "Optik", day(s.at)]) },
    { name: "Sorular", head: ["Soru", "Metin", "Konu", "Kazanım", "Doğru cevap", "Başarı", "Tam doğru", "Boş", "Değerlendirilecek", "A", "B", "C", "D", "E", "Doğru dedi", "Yanlış dedi"], rows: r.items.map((i) => [i.n, i.label, i.topic, i.objective, i.answer === "*" ? "İptal" : i.answer, p(i.pct), i.right, i.blank, i.pending, ...["A", "B", "C", "D", "E"].map((x): Cell => (i.options.includes(x) && !i.options.includes("Y") ? i.dist[x] ?? 0 : null)), i.options.includes("Y") ? i.dist.D ?? 0 : null, i.options.includes("Y") ? i.dist.Y ?? 0 : null]) },
    g("Konular", r.topics), ...(r.objectives.length ? [g("Kazanımlar", r.objectives)] : []),
    { name: "Cevaplar", head: ["Öğrenci", "Numara", ...r.items.map((i) => `${i.n}. soru`)], rows: r.rows.map((s) => [who(s), s.no, ...r.items.map((i): Cell => { const x = s.per[i.id]; return !x ? null : x.r === null ? "?" : x.blank ? "boş" : x.a === "*" ? "çift" : x.a || p(Math.round(x.r * 1000) / 10); })]) },
  ]);
}
