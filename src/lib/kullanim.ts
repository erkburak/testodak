import "server-only";
import type { CurrentUser } from "./auth";
import type { Tx } from "./db";
import { AppError } from "./errors";
const YUKSELT = "Paketinizi Aboneliğim sayfasından görebilirsiniz.";
// Sayıp ekleme işlemleri kullanıcı başına sıraya girer; eşzamanlı istekler sınırı aşamaz.
const kilit = (tx: Tx, id: string) => tx`select pg_advisory_xact_lock(hashtext(${id}))`;
/** RLS altında kullanıcının bu ay hazırladığı sınav, sakladığı kâğıt ve açık online sınav sayısı. */
export async function kullanim(tx: Tx) {
  const [r] = await tx`select coalesce((select exams from exam_usage where month = bu_ay()), 0)::int as sinav, (select count(*) from optical_scans)::int as optik, (select count(*) from online_examinations where status = 'yayinda' and (ends_at is null or ends_at > now()))::int as online`;
  return r as unknown as { sinav: number; optik: number; online: number };
}
/** Sınırın altına inen paketlerde eski sınav düzenlenebilir ve küçültülebilir, yalnızca büyütülemez. */
export function soruSiniri(u: CurrentUser, n: number, once = 0) {
  const m = u.limits.maks_soru; if (m && n > m && n > once) throw new AppError(`${u.planName} pakette bir sınavda en fazla ${m} soru olabilir. ${YUKSELT}`, 402);
}
export async function sinavSiniri(tx: Tx, u: CurrentUser) {
  const m = u.limits.aylik_sinav; if (!m) return; await kilit(tx, u.id);
  if ((await kullanim(tx)).sinav >= m) throw new AppError(`${u.planName} pakette ayda en fazla ${m} sınav hazırlanabilir. Hakkınız ayın ilk günü yenilenir. ${YUKSELT}`, 402);
}
export async function optikSiniri(tx: Tx, u: CurrentUser) {
  const m = u.limits.optik_depo; if (!m) return; await kilit(tx, u.id);
  if ((await kullanim(tx)).optik >= m) throw new AppError(`${u.planName} pakette en fazla ${m} okutulmuş kâğıt saklanabilir. Eski kâğıtları silebilir ya da paketinizi yükseltebilirsiniz.`, 402);
}
export async function onlineSiniri(tx: Tx, u: CurrentUser, haric: string | null = null) {
  const m = u.limits.online_esz; if (!m) return; await kilit(tx, u.id);
  const [r] = await tx`select count(*)::int as n from online_examinations where status = 'yayinda' and (ends_at is null or ends_at > now()) and id is distinct from ${haric}::uuid`;
  if (r.n >= m) throw new AppError(`${u.planName} pakette aynı anda en fazla ${m} online sınav açık olabilir. Önce açık bir sınavı kapatın ya da paketinizi yükseltin.`, 402);
}
/** Öğrenci girişinde sınav sahibinin paketine bakılır. Çağıran, sınav satırını kilitlemiş olmalı. */
export async function katilimciSiniri(tx: Tx, online: string, owner: string) {
  const [r] = await tx`select coalesce((pl.limits->>'online_katilimci')::int, 0) as m, (select count(*)::int from examination_participants where online_exam_id = ${online}) as n
    from plans pl where pl.code = coalesce((select plan_code from subscriptions where user_id = ${owner} and status = 'aktif' limit 1), 'ucretsiz')`;
  if (r?.m && r.n >= r.m) throw new AppError("Bu sınavın katılımcı sınırı doldu. Öğretmeninize haber verin.", 403);
}
