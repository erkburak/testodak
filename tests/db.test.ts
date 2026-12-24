// Yerel PostgreSQL gerektirir: node scripts/yerel/basla.mjs --sadece-altyapi
import postgres, { type TransactionSql } from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:55432/postgres";
const sql = postgres(url, { max: 6, onnotice() {}, connect_timeout: 3 });
const up = await sql`select 1`.then(() => true, () => false);
let a = "", b = "";
const as = <T>(id: string, fn: (tx: TransactionSql) => Promise<T>) => sql.begin(async (tx) => {
  await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: id })}, true), set_config('role', 'authenticated', true)`; return fn(tx);
});
const user = async (n: string) => (await sql`insert into auth.users (email, raw_user_meta_data) values (${`${n}-${crypto.randomUUID()}@ornek.test`}, ${sql.json({ full_name: n })}) returning id`)[0].id as string;
const bal = async (id: string) => { const [r] = await sql`select plan_credits + extra_credits as n from credit_balances where user_id = ${id}`; return r.n as number; };
beforeAll(async () => { if (up) { a = await user("Ayşe"); b = await user("Barış"); } });
afterAll(async () => { if (up) await sql`delete from auth.users where id in ${sql([a, b])}`; await sql.end(); });

describe.skipIf(!up)("RLS", () => {
  it("bir öğretmen diğerinin sorusunu göremez, değiştiremez, silemez", async () => {
    const [q] = await as(a, (tx) => tx`insert into questions (owner_id, type, body) values (${a}, 'acik_uclu', 'gizli') returning id`);
    expect(await as(b, (tx) => tx`select id from questions where id = ${q.id}`)).toHaveLength(0);
    expect((await as(b, (tx) => tx`update questions set body = 'x' where id = ${q.id}`)).count).toBe(0);
    expect((await as(b, (tx) => tx`delete from questions where id = ${q.id}`)).count).toBe(0);
    await expect(as(b, (tx) => tx`insert into question_options values (${q.id}, 'A', 'x')`)).rejects.toThrow();
    const [e] = await as(b, (tx) => tx`insert into examinations (owner_id, title) values (${b}, 'Sınav') returning id`);
    await expect(as(b, (tx) => tx`insert into examination_questions (exam_id, question_id, owner_id, position) values (${e.id}, ${q.id}, ${b}, 1)`)).rejects.toThrow(/yetki/);
  });
  it("başkası adına kayıt açılamaz", async () => { await expect(as(b, (tx) => tx`insert into questions (owner_id, type) values (${a}, 'acik_uclu')`)).rejects.toThrow(/row-level/); });
  it("kullanıcı kendini yönetici yapamaz, kredi yazamaz", async () => {
    await expect(as(a, (tx) => tx`update profiles set role = 'yonetici' where id = ${a}`)).rejects.toThrow(/permission/);
    await expect(as(a, (tx) => tx`update credit_balances set extra_credits = 999 where user_id = ${a}`)).rejects.toThrow(/permission/);
    await expect(as(a, (tx) => tx`select credit_grant(${a}, 100, 'yonetici', 'k', '')`)).rejects.toThrow(/permission/);
    await expect(as(a, (tx) => tx`update subscriptions set plan_code = 'ogretmen_pro' where user_id = ${a}`)).rejects.toThrow(/permission/);
  });
  it("AI anahtarları ve misafir verileri kapalıdır", async () => {
    for (const t of ["ai_providers", "ai_usage_logs", "guest_sessions", "system_settings", "activity_logs"]) await expect(as(a, (tx) => tx`select * from ${tx(t)}`)).rejects.toThrow(/permission/);
  });
  it("ders notları yalnızca sahibine açıktır", async () => {
    const [n] = await as(a, (tx) => tx`insert into lesson_notes (owner_id, title, doc) values (${a}, 'Not', '{}') returning id`);
    expect(await as(b, (tx) => tx`select id from lesson_notes where id = ${n.id}`)).toHaveLength(0);
    expect((await as(b, (tx) => tx`update lesson_notes set title = 'x' where id = ${n.id}`)).count).toBe(0);
    await expect(as(b, (tx) => tx`insert into lesson_notes (owner_id, title, doc) values (${a}, 'x', '{}')`)).rejects.toThrow(/row-level/);
  });
  it("askıya alınan kullanıcı verisine erişemez", async () => {
    await sql`update profiles set status = 'askida' where id = ${a}`;
    expect(await as(a, (tx) => tx`select id from questions`)).toHaveLength(0);
    await sql`update profiles set status = 'aktif' where id = ${a}`;
  });
  it("tüm public tablolarda RLS açıktır", async () => { expect(await sql`select relname from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity`).toHaveLength(0); });
  it("dosya yalnızca kendi klasörüne yazılır", async () => {
    await as(a, (tx) => tx`insert into storage.objects (bucket_id, name) values ('dosyalar', ${`${a}/x.pdf`})`);
    await expect(as(a, (tx) => tx`insert into storage.objects (bucket_id, name) values ('dosyalar', ${`${b}/x.pdf`})`)).rejects.toThrow(/row-level/);
    expect(await as(b, (tx) => tx`select * from storage.objects`)).toHaveLength(0);
  });
});

describe.skipIf(!up)("aylık AI sorusu hakkı", () => {
  const spend = async (id: string, n: number, k: string) => (await sql`select credit_spend(${id}, ${n}, ${k}, 'test') as r`)[0].r as string;
  it("aynı anahtarla iki kez düşmez, bir kez iade eder", async () => {
    const k = crypto.randomUUID(), start = await bal(a);
    expect((await Promise.all([1, 2, 3, 4].map(() => spend(a, 5, k)))).sort()).toEqual(["tamam", "zaten_islendi", "zaten_islendi", "zaten_islendi"]);
    expect(await bal(a)).toBe(start - 5);
    const r = await Promise.all([1, 2, 3].map(() => sql`select credit_refund(${k}, null, 'iade') as r`));
    expect(r.map((x) => x[0].r).sort()).toEqual([0, 0, 5]);
    expect(await bal(a)).toBe(start);
  });
  it("eşzamanlı isteklerde bakiye eksiye düşmez", async () => {
    await sql`update subscriptions set plan_code = 'ogretmen_pro' where user_id = ${b}`;
    await sql`update credit_balances set plan_credits = 6, extra_credits = 4 where user_id = ${b}`;
    const r = await Promise.all(Array.from({ length: 6 }, () => spend(b, 3, crypto.randomUUID())));
    expect(r.filter((x) => x === "tamam")).toHaveLength(3);
    expect(await bal(b)).toBe(1);
  });
  it("günlük limiti uygular ve kısmi iade yapar", async () => {
    await sql`update credit_balances set plan_credits = 100 where user_id = ${a}`;
    const k = crypto.randomUUID();
    await sql`update subscriptions set plan_code = 'ogretmen' where user_id = ${a}`; await sql`update plans set daily_credit_limit = 15 where code = 'ogretmen'`;
    try {
    expect(await spend(a, 15, k)).toBe("tamam");
    expect(await spend(a, 1, crypto.randomUUID())).toBe("gunluk_limit");
    expect((await sql`select credit_refund(${k}, 4, 'kısmi') as r`)[0].r).toBe(4);
    expect(await spend(a, 4, crypto.randomUUID())).toBe("tamam");
    } finally { await sql`update plans set daily_credit_limit = 0 where code = 'ogretmen'`; await sql`update subscriptions set plan_code = 'ucretsiz' where user_id = ${a}`; }
  });
  it("dönem bitince soru hakkını bir kez yeniler", async () => {
    await sql`update credit_balances set plan_credits = 2, extra_credits = 7, period_end = now() - interval '1 day' where user_id = ${a}`;
    await sql`select credit_refresh(${a})`; await sql`select credit_refresh(${a})`;
    const [r] = await sql`select plan_credits, extra_credits, period_end > now() as ok from credit_balances where user_id = ${a}`;
    expect(r).toMatchObject({ plan_credits: 5, extra_credits: 7, ok: true });
  });
  it("istek sınırlayıcı eşiği aşınca reddeder", async () => {
    const k = crypto.randomUUID(), r = [];
    for (let i = 0; i < 4; i++) r.push((await sql`select rate_hit(${k}, 3, 3600) as r`)[0].r);
    expect(r).toEqual([true, true, true, false]);
  });
});
