-- Sınav Kağıdı Hazırla'da kaydedilen taslaklar: sorular, sayfadaki yerleri ve bütün seçimler. PDF'in kendisi öğretmenin tarayıcısında kalır.
create table public.exam_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  question_count int not null default 0 check (question_count between 0 and 400),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and length(doc::text) < 6000000),
  paths text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.exam_drafts (owner_id, updated_at desc);
alter table public.exam_drafts enable row level security;
revoke all on public.exam_drafts from anon, authenticated;
grant select, insert, update, delete on public.exam_drafts to authenticated;
create policy sahip on public.exam_drafts for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_active_user())) with check (owner_id = (select auth.uid()) and (select public.is_active_user()));
create trigger touch before update on public.exam_drafts for each row execute function public.touch_updated_at();
