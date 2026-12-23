import { api, uuid } from "@/lib/api";
import { csv } from "@/lib/csv";
import { withUser } from "@/lib/db";
import { loadForm } from "@/lib/optik/sunucu";
export const GET = api(async (_r, { user, params }) => { const f = await withUser(user.id, (tx) => loadForm(tx, uuid(params.id))); return csv([["Numara", "Ad soyad", "Sınıf", "Kitapçık", "Durum", "Doğru", "Yanlış", "Kısmi", "Boş", "Değerlendirilecek", "Puan", "Tam puan", ...f.layout.items.map((_, i) => `${i + 1}. soru`)], ...f.scans.map((s) => [s.number, s.name, s.cls, s.booklet, s.status === "tamam" ? "Onaylı" : "Kontrol bekliyor", s.result.correct, s.result.wrong, s.result.partial, s.result.blank, s.result.pending, s.result.score, s.result.max, ...s.result.per.map((p) => (p.got === "bekliyor" ? "?" : p.a === "*" ? "çift" : p.a))])], "optik-sonuclar"); });
