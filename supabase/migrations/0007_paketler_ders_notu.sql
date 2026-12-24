-- Kredi yerine aylık yapay zekâ sorusu hakkı. credit_* tabloları aynı kalır: 1 birim = 1 yapay zekâ sorusu (atomik sayaç ve iade).
insert into public.plans (code, name, description, price_monthly, monthly_credits, daily_credit_limit, limits, features, position) values
('ogretmen','Öğretmen','Düzenli sınav ve ders notu hazırlayanlar için.',99,40,0,'{"maks_sinav":0,"maks_pdf_sayfa":60,"kitapcik":true,"filigransiz":true,"online":true,"optik":true,"rapor":true}',
  array['Sınırsız sınav ve ders notu','A/B/C/D kitapçıkları ve ZIP','Online sınav ve optik okuyucu','PDF ve Excel başarı raporları','Kendi logonuz, Testodak ibaresi yok'],2)
on conflict (code) do nothing;
update public.plans set name = 'Öğretmen Pro', description = 'Yapay zekâ ile daha çok soru hazırlayanlar için.', price_monthly = 149, monthly_credits = 80, daily_credit_limit = 0, position = 3,
  limits = '{"maks_sinav":0,"maks_pdf_sayfa":100,"kitapcik":true,"filigransiz":true,"online":true,"optik":true,"rapor":true}',
  features = array['Öğretmen paketindeki her şey','İki kat yapay zekâ sorusu','Yapay zekâya 100 sayfaya kadar kaynak'] where code = 'ogretmen_pro';
update public.plans set description = 'Platformu tanımak ve küçük sınavlar için.', price_monthly = 0, monthly_credits = 5, daily_credit_limit = 0,
  features = array['PDF ve görselden soru kırpma','Ders notu oluşturucu','Kişisel soru bankası','PDF çıktısı'] where code = 'ucretsiz';
update public.plans set active = false, position = 4 where code = 'kurum';
-- Eski kredi bakiyeleri yeni aylık haklara çevrilir.
insert into public.credit_transactions (user_id, kind, plan_delta, extra_delta, key, description)
  select b.user_id, 'plan', p.monthly_credits - b.plan_credits, -b.extra_credits, 'paket-gecisi:' || b.user_id, 'Aylık AI sorusu hakkı' from public.credit_balances b
  left join public.subscriptions s on s.user_id = b.user_id and s.status = 'aktif' join public.plans p on p.code = coalesce(s.plan_code, 'ucretsiz') on conflict (key) do nothing;
update public.credit_balances b set extra_credits = 0, plan_credits = (select p.monthly_credits from public.plans p where p.code = coalesce((select s.plan_code from public.subscriptions s where s.user_id = b.user_id and s.status = 'aktif'), 'ucretsiz'));

/* ---------- Ders notları ---------- */
create table public.lesson_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  subject text, grade int check (grade between 1 and 12), topic text,
  doc jsonb not null check (pg_column_size(doc) < 3000000),
  version int not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.lesson_notes (owner_id, updated_at desc);
alter table public.lesson_notes enable row level security;
grant select, insert, update, delete on public.lesson_notes to authenticated;
create policy sahip on public.lesson_notes for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_active_user())) with check (owner_id = (select auth.uid()) and (select public.is_active_user()));
create trigger touch before update on public.lesson_notes for each row execute function public.touch_updated_at();
