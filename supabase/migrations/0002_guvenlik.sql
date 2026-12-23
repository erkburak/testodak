-- RLS: her tablo kapalı başlar, yalnızca gereken yetki verilir.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create or replace function public.is_active_user() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and status = 'aktif') $$;
revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

-- Öğretmenin tam yetkili olduğu tablolar (yalnızca kendi satırları)
do $$ declare t text; begin
  foreach t in array array['uploaded_documents','document_pages','questions','question_images','question_bank','extracted_questions',
    'question_crop_regions','examinations','examination_questions','examination_booklets','booklet_questions','online_examinations',
    'examination_participants','examination_answers','optical_forms','optical_scans','examination_results','reports'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy sahip on public.%I for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_active_user())) with check (owner_id = (select auth.uid()) and (select public.is_active_user()))', t);
  end loop;
end $$;

grant select, insert, update, delete on public.question_options to authenticated;
create policy sahip on public.question_options for all to authenticated
  using (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = (select auth.uid())));

-- Çocuk satırlar yalnızca kullanıcının kendi üst kayıtlarına bağlanabilir.
create or replace function public.check_parent_owner() returns trigger language plpgsql security definer set search_path = '' as $$
declare i int := 0; ok boolean; r jsonb := to_jsonb(new);
begin
  while i < tg_nargs loop
    if r ->> tg_argv[i] is not null then
      execute format('select owner_id = $1 from public.%I where id = $2', tg_argv[i+1]) into ok using new.owner_id, (r ->> tg_argv[i])::uuid;
      if ok is distinct from true then raise exception 'Bu kayda erişim yetkiniz yok.' using errcode = '42501'; end if;
    end if;
    i := i + 2;
  end loop;
  return new;
end $$;
revoke all on function public.check_parent_owner() from public, anon, authenticated;
do $$ declare a text[]; begin
  foreach a slice 1 in array array[
    ['document_pages','document_id','uploaded_documents','',''], ['extracted_questions','document_id','uploaded_documents','question_id','questions'],
    ['question_crop_regions','extracted_id','extracted_questions','',''], ['question_images','question_id','questions','',''],
    ['question_bank','question_id','questions','',''], ['examination_questions','exam_id','examinations','question_id','questions'],
    ['examination_booklets','exam_id','examinations','',''], ['booklet_questions','booklet_id','examination_booklets','question_id','questions'],
    ['online_examinations','exam_id','examinations','',''], ['optical_forms','exam_id','examinations','',''],
    ['optical_scans','form_id','optical_forms','',''], ['reports','exam_id','examinations','',''],
    ['examination_participants','online_exam_id','online_examinations','',''], ['examination_answers','participant_id','examination_participants','question_id','questions'],
    ['examination_results','exam_id','examinations','participant_id','examination_participants']] loop
    execute format('create trigger ust_sahip before insert or update on public.%I for each row execute function public.check_parent_owner(%s)', a[1],
      concat_ws(',', quote_literal(a[2]), quote_literal(a[3]), nullif(quote_literal(a[4]), ''''''), nullif(quote_literal(a[5]), '''''')));
  end loop;
end $$;

-- Profil: rol ve durum kullanıcı tarafından değiştirilemez.
grant select on public.profiles to authenticated;
grant update (full_name, onboarded_at) on public.profiles to authenticated;
create policy kendi_oku on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy kendi_guncelle on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, update (branch, grades, institution_name, logo_path, exam_defaults) on public.teacher_settings to authenticated;
create policy kendi on public.teacher_settings for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Yalnızca okunabilen kişisel kayıtlar
do $$ declare t text; begin
  foreach t in array array['subscriptions','credit_balances','credit_transactions','payments','background_jobs','notifications'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy kendi_oku on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
grant update (read_at) on public.notifications to authenticated;
create policy kendi_guncelle on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.institution_members, public.institutions to authenticated;
create policy uye_oku on public.institution_members for select to authenticated using (user_id = (select auth.uid()));
create policy uye_oku on public.institutions for select to authenticated using (exists (select 1 from public.institution_members m where m.institution_id = id and m.user_id = (select auth.uid())));

-- Herkese açık başvuru verileri
grant select on public.plans, public.grades, public.subjects, public.topics, public.subtopics, public.learning_objectives, public.curriculum_versions to anon, authenticated;
create policy acik on public.plans for select to anon, authenticated using (active);
do $$ declare t text; begin
  foreach t in array array['grades','subjects','topics','subtopics','learning_objectives','curriculum_versions'] loop
    execute format('create policy acik on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
-- ai_*, activity_logs, system_settings, rate_limits, guest_*: politika yok; yalnızca sunucu erişir.

/* ---------- Kayıt tetikleyicisi ---------- */
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  insert into public.profiles (id, email, full_name)
    values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 120));
  insert into public.teacher_settings (user_id) values (new.id);
  insert into public.subscriptions (user_id, plan_code) values (new.id, 'ucretsiz');
  select monthly_credits into c from public.plans where code = 'ucretsiz';
  insert into public.credit_balances (user_id, plan_credits, period_end) values (new.id, coalesce(c, 0), now() + interval '1 month');
  insert into public.credit_transactions (user_id, kind, plan_delta, key, description) values (new.id, 'plan', coalesce(c, 0), 'baslangic:' || new.id, 'Ücretsiz plan kredisi');
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

/* ---------- Kredi: atomik düşüm, tek seferlik iade ---------- */
create or replace function public.credit_refresh(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare b public.credit_balances; p public.plans; e timestamptz;
begin
  select * into b from public.credit_balances where user_id = p_user for update;
  if not found or b.period_end > now() then return; end if;
  update public.subscriptions set status = 'suresi_doldu' where user_id = p_user and status = 'aktif' and plan_code <> 'ucretsiz' and period_end < now();
  if not exists (select 1 from public.subscriptions where user_id = p_user and status = 'aktif') then
    insert into public.subscriptions (user_id, plan_code) values (p_user, 'ucretsiz');
  end if;
  select pl.* into p from public.plans pl join public.subscriptions s on s.plan_code = pl.code where s.user_id = p_user and s.status = 'aktif';
  e := b.period_end;
  while e <= now() loop e := e + interval '1 month'; end loop;
  insert into public.credit_transactions (user_id, kind, plan_delta, key, description)
    values (p_user, 'plan', p.monthly_credits - b.plan_credits, 'donem:' || p_user || ':' || e::date, p.name || ' plan yenilemesi');
  update public.credit_balances set plan_credits = p.monthly_credits, period_end = e where user_id = p_user;
end $$;

create or replace function public.credit_spend(p_user uuid, p_amount int, p_key text, p_desc text) returns text language plpgsql security definer set search_path = '' as $$
declare b public.credit_balances; lim int; used int; from_plan int;
begin
  if p_amount < 0 then raise exception 'Geçersiz kredi miktarı'; end if;
  perform public.credit_refresh(p_user);
  select * into b from public.credit_balances where user_id = p_user for update;
  if not found then return 'hesap_yok'; end if;
  if exists (select 1 from public.credit_transactions where key = p_key) then return 'zaten_islendi'; end if;
  if b.plan_credits + b.extra_credits < p_amount then return 'yetersiz'; end if;
  select daily_credit_limit into lim from public.plans pl join public.subscriptions s on s.plan_code = pl.code where s.user_id = p_user and s.status = 'aktif';
  if coalesce(lim, 0) > 0 then
    select coalesce(-sum(amount), 0) into used from public.credit_transactions
      where user_id = p_user and kind in ('kullanim','iade') and created_at >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
    if used + p_amount > lim then return 'gunluk_limit'; end if;
  end if;
  from_plan := least(b.plan_credits, p_amount);
  update public.credit_balances set plan_credits = plan_credits - from_plan, extra_credits = extra_credits - (p_amount - from_plan) where user_id = p_user;
  insert into public.credit_transactions (user_id, kind, plan_delta, extra_delta, key, description) values (p_user, 'kullanim', -from_plan, -(p_amount - from_plan), p_key, p_desc);
  return 'tamam';
end $$;

-- p_amount null ise tamamını iade eder; aynı düşüm yalnızca bir kez iade edilebilir.
create or replace function public.credit_refund(p_key text, p_amount int, p_desc text) returns int language plpgsql security definer set search_path = '' as $$
declare t public.credit_transactions; n int; ex int;
begin
  select * into t from public.credit_transactions where key = p_key and kind = 'kullanim';
  if not found then return 0; end if;
  perform 1 from public.credit_balances where user_id = t.user_id for update;
  if exists (select 1 from public.credit_transactions where key = 'iade:' || p_key) then return 0; end if;
  n := least(greatest(coalesce(p_amount, -t.amount), 0), -t.amount);
  if n = 0 then return 0; end if;
  ex := least(n, -t.extra_delta); -- önce satın alınan krediyi geri ver
  update public.credit_balances set extra_credits = extra_credits + ex, plan_credits = plan_credits + (n - ex) where user_id = t.user_id;
  insert into public.credit_transactions (user_id, kind, plan_delta, extra_delta, key, description) values (t.user_id, 'iade', n - ex, ex, 'iade:' || p_key, p_desc);
  return n;
end $$;

create or replace function public.credit_grant(p_user uuid, p_amount int, p_kind text, p_key text, p_desc text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.credit_balances where user_id = p_user for update;
  if not found or exists (select 1 from public.credit_transactions where key = p_key) then return false; end if;
  update public.credit_balances set extra_credits = extra_credits + p_amount where user_id = p_user;
  insert into public.credit_transactions (user_id, kind, extra_delta, key, description) values (p_user, p_kind, p_amount, p_key, p_desc);
  return true;
end $$;

create or replace function public.rate_hit(p_key text, p_limit int, p_seconds int) returns boolean language plpgsql security definer set search_path = '' as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds); n int;
begin
  insert into public.rate_limits as r (key, window_start) values (p_key, w) on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into n;
  if random() < 0.02 then delete from public.rate_limits where window_start < now() - interval '2 days'; end if;
  return n <= p_limit;
end $$;

do $$ declare f text; begin
  foreach f in array array['credit_refresh(uuid)','credit_spend(uuid,int,text,text)','credit_refund(text,int,text)','credit_grant(uuid,int,text,text,text)','rate_hit(text,int,int)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

/* ---------- Dosya deposu ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('dosyalar', 'dosyalar', false, 26214400, array['application/pdf','image/jpeg','image/png','image/webp'])
  on conflict (id) do nothing;
create policy "testodak kendi klasoru" on storage.objects for all to authenticated
  using (bucket_id = 'dosyalar' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_active_user()))
  with check (bucket_id = 'dosyalar' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_active_user()));
