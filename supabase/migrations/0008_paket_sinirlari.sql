-- Paket sınırları: hepsi plans.limits içinde durur ve yönetim panelinden değişir. Sayılarda 0 = sınırsız.
-- Aylık sınav sayacı ayrı tutulur; sınavı silmek o ayın hakkını geri vermez.
create table public.exam_usage (
  user_id uuid not null references public.profiles(id) on delete cascade, month date not null,
  exams int not null default 0, primary key (user_id, month)
);
alter table public.exam_usage enable row level security;
revoke all on public.exam_usage from anon, authenticated;
grant select on public.exam_usage to authenticated;
create policy sahip on public.exam_usage for select to authenticated using (user_id = (select auth.uid()));
create function public.bu_ay() returns date language sql stable set search_path = '' as $$ select date_trunc('month', now() at time zone 'Europe/Istanbul')::date $$;
create function public.count_exam() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.exam_usage (user_id, month, exams) values (new.owner_id, public.bu_ay(), 1)
    on conflict (user_id, month) do update set exams = public.exam_usage.exams + 1;
  return null;
end $$;
revoke all on function public.count_exam() from public, anon, authenticated;
create trigger aylik_sayac after insert on public.examinations for each row execute function public.count_exam();
insert into public.exam_usage (user_id, month, exams)
  select owner_id, public.bu_ay(), count(*) from public.examinations where (created_at at time zone 'Europe/Istanbul') >= public.bu_ay() group by owner_id;
create index if not exists optical_scans_sahip on public.optical_scans (owner_id);

update public.plans set limits = (limits - 'maks_sinav') || '{"maks_soru":15,"aylik_sinav":30,"optik_depo":20,"online_katilimci":20,"online_esz":1,"gelismis":false,"online":true,"optik":true}',
  features = array['PDF ve fotoğraftan soru kırpma','Ders notu oluşturucu','Kişisel soru bankası','Online sınav ve optik okuyucu'] where code = 'ucretsiz';
update public.plans set name = 'Pro', limits = (limits - 'maks_sinav') || '{"maks_soru":100,"aylik_sinav":0,"optik_depo":250,"online_katilimci":250,"online_esz":20,"gelismis":true,"online":true,"optik":true}',
  features = array['Ücretsiz paketteki her şey','A/B/C/D kitapçıkları ve ZIP','PDF ve Excel başarı raporları','Kendi logonuz, Testodak ibaresi yok'] where code = 'ogretmen';
update public.plans set name = 'Kurumsal', description = 'Çok sayıda sınıfı ve öğrencisi olanlar için.', limits = (limits - 'maks_sinav') || '{"maks_soru":200,"aylik_sinav":0,"optik_depo":1000,"online_katilimci":1000,"online_esz":100,"gelismis":true,"online":true,"optik":true}',
  features = array['Pro paketteki her şey','En yüksek öğrenci ve kâğıt sınırları','İki kat yapay zekâ sorusu'] where code = 'ogretmen_pro';
-- Hiç satışa açılmamış eski "Kurum" satırı, yeni Kurumsal paketle karışmasın.
delete from public.plans p where p.code = 'kurum' and not active and not exists (select 1 from public.subscriptions s where s.plan_code = p.code);
