import { api, uuid } from "@/lib/api";
import { csv } from "@/lib/csv";
import { withUser } from "@/lib/db";
import { monitor } from "@/lib/online-izle";
export const GET = api(async (_r, { user, params }) => {
  const m = await withUser(user.id, (tx) => monitor(tx, uuid(params.id))), l = [["Ad soyad", "Numara", "Sınıf", "Durum", "Doğru", "Yanlış", "Kısmi", "Boş", "Değerlendirilecek", "Puan", "Tam puan"], ...m.rows.map((r) => [r.name, r.no, r.cls, r.finished ? "Bitirdi" : "Sürüyor", r.result?.correct, r.result?.wrong, r.result?.partial, r.result?.blank, r.result?.pending, r.result?.score, r.result?.max])];
  return csv(l, `sonuclar-${m.code}`);
});
