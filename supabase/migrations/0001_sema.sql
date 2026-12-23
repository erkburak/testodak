-- Testodak çekirdek şema
create extension if not exists pgcrypto;

/* ---------- Yardımcılar ---------- */
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

/* ---------- Kullanıcılar ve kurumlar ---------- */
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 160),
  city text, tax_no text, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  email text not null,
  role text not null default 'ogretmen' check (role in ('ogretmen','yonetici')),
  status text not null default 'aktif' check (status in ('aktif','askida')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.teacher_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  branch text, grades smallint[] not null default '{}', institution_name text, logo_path text,
  exam_defaults jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.institution_members (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'ogretmen' check (role in ('ogretmen','kurum_yoneticisi')),
  created_at timestamptz not null default now(),
  primary key (institution_id, user_id)
);
create index on public.institution_members (user_id);

/* ---------- Plan, abonelik, kredi, ödeme ---------- */
create table public.plans (
  code text primary key,
  name text not null, description text not null default '',
  price_monthly numeric(10,2),               -- null: fiyat henüz açıklanmadı
  monthly_credits int not null default 0 check (monthly_credits >= 0),
  daily_credit_limit int not null default 0, -- 0: sınırsız
  limits jsonb not null default '{}',        -- maks_sinav, maks_pdf_sayfa, kitapcik, filigransiz
  features text[] not null default '{}',
  active boolean not null default true, position int not null default 0,
  updated_at timestamptz not null default now()
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  institution_id uuid references public.institutions(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status text not null default 'aktif' check (status in ('aktif','odeme_bekliyor','iptal','suresi_doldu')),
  period_start timestamptz not null default now(),
  period_end timestamptz,
  provider_ref text,
  created_at timestamptz not null default now(),
  check (user_id is not null or institution_id is not null)
);
create unique index subscriptions_one_active on public.subscriptions (user_id) where status = 'aktif' and user_id is not null;
create index on public.subscriptions (plan_code);
create table public.credit_balances (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  plan_credits int not null default 0 check (plan_credits >= 0),
  extra_credits int not null default 0 check (extra_credits >= 0),
  period_end timestamptz not null,
  updated_at timestamptz not null default now()
);
create table public.credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('kullanim','iade','plan','satin_alma','yonetici')),
  plan_delta int not null default 0, extra_delta int not null default 0,
  amount int generated always as (plan_delta + extra_delta) stored,
  key text not null unique,                  -- aynı işlem ikinci kez işlenemez
  description text not null default '',
  created_at timestamptz not null default now()
);
create index on public.credit_transactions (user_id, created_at desc);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  provider text not null default 'iyzico', provider_ref text unique,
  kind text not null check (kind in ('abonelik','kredi')),
  plan_code text references public.plans(code), credits int,
  amount numeric(10,2) not null, currency text not null default 'TRY' check (currency = 'TRY'),
  status text not null default 'bekliyor' check (status in ('bekliyor','basarili','basarisiz','iade')),
  error text, created_at timestamptz not null default now(), paid_at timestamptz
);
create index on public.payments (user_id, created_at desc);

/* ---------- Yapay zekâ ---------- */
create table public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  kind text not null unique check (kind in ('gemini','openai','anthropic')),
  name text not null, api_key_enc text, key_hint text,
  active boolean not null default false,
  last_test_at timestamptz, last_test_ok boolean, last_test_message text,
  updated_at timestamptz not null default now()
);
create table public.ai_models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  model_id text not null, display_name text not null,
  input_usd numeric(10,4), output_usd numeric(10,4), -- 1 milyon token başına
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (provider_id, model_id)
);
create table public.ai_task_models (
  task text primary key check (task in ('soru_uretimi','gorsel_analiz','dogrulama')),
  model_id uuid references public.ai_models(id) on delete set null,
  fallback_model_id uuid references public.ai_models(id) on delete set null
);
create table public.background_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  guest_id uuid,
  type text not null check (type in ('pdf_analiz','soru_uretimi','gorsel_metin')),
  status text not null default 'bekliyor' check (status in ('bekliyor','isleniyor','tamamlandi','basarisiz','mudahale')),
  progress smallint not null default 0 check (progress between 0 and 100),
  message text not null default '', payload jsonb not null default '{}', result jsonb, error text,
  attempts int not null default 0, lease_until timestamptz,
  credit_key text,
  created_at timestamptz not null default now(), finished_at timestamptz
);
create index on public.background_jobs (user_id, created_at desc);
create index on public.background_jobs (status, lease_until);
create table public.ai_usage_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  job_id uuid references public.background_jobs(id) on delete set null,
  provider text not null, model text not null, task text not null,
  input_tokens int not null default 0, output_tokens int not null default 0,
  cost_usd numeric(12,6), duration_ms int not null default 0,
  success boolean not null, error text, credits int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.ai_usage_logs (created_at desc);
create index on public.ai_usage_logs (user_id, created_at desc);

/* ---------- Müfredat ---------- */
create table public.curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, source_url text, verified boolean not null default false,
  active boolean not null default false, created_at timestamptz not null default now()
);
create unique index curriculum_one_active on public.curriculum_versions (active) where active;
create table public.grades (level smallint primary key check (level between 1 and 12), name text not null);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.curriculum_versions(id) on delete cascade,
  grade smallint not null references public.grades(level), name text not null, position int not null default 0,
  unique (version_id, grade, name)
);
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null, position int not null default 0, unique (subject_id, name)
);
create table public.subtopics (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  name text not null, position int not null default 0, unique (topic_id, name)
);
create table public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  subtopic_id uuid references public.subtopics(id) on delete cascade,
  code text not null, description text not null, position int not null default 0,
  unique (topic_id, code)
);
create index on public.learning_objectives (subtopic_id);

/* ---------- Belgeler ve çıkarılan sorular ---------- */
create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, path text not null, mime text not null, size_bytes bigint not null,
  page_count int, columns int, warnings text[] not null default '{}',
  status text not null default 'bekliyor' check (status in ('bekliyor','isleniyor','tamamlandi','basarisiz','mudahale')),
  job_id uuid references public.background_jobs(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.uploaded_documents (owner_id, created_at desc);
create table public.document_pages (
  document_id uuid not null references public.uploaded_documents(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  page_no int not null, path text not null, width real not null, height real not null,
  primary key (document_id, page_no)
);

/* Müfredat değişse de eski sorular bozulmasın diye sınıf/ders/konu metin olarak da saklanır. */
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('coktan_secmeli','dogru_yanlis','bosluk_doldurma','eslestirme','kisa_cevap','acik_uclu')),
  body text not null default '',
  extra jsonb not null default '{}',          -- tablo, grafik, eslestirme
  answer text not null default '',            -- çoktan seçmelide şık harfi
  explanation text not null default '',
  grade smallint, subject text, topic text, subtopic text, objective text,
  objective_id uuid references public.learning_objectives(id) on delete set null,
  difficulty text not null default 'orta' check (difficulty in ('kolay','orta','zor')),
  source text not null default 'elle' check (source in ('elle','pdf','ai')),
  source_label text,
  use_image boolean not null default false,   -- sınavda metin yerine orijinal görsel
  verified text not null default 'yok' check (verified in ('yok','uyumlu','supheli')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.questions (owner_id, created_at desc);
create index on public.questions (owner_id, grade, subject);
create index questions_search on public.questions using gin (to_tsvector('simple', body || ' ' || coalesce(topic,'') || ' ' || coalesce(objective,'')));
create table public.question_options (
  question_id uuid not null references public.questions(id) on delete cascade,
  label char(1) not null check (label in ('A','B','C','D','E')), body text not null default '',
  primary key (question_id, label)
);
create table public.question_images (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('orijinal','ek','ortak')),
  path text not null, width int not null, height int not null, position int not null default 0
);
create index on public.question_images (question_id);
create table public.question_bank (
  question_id uuid primary key references public.questions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  institution_id uuid references public.institutions(id) on delete set null, -- ileride kurum paylaşımı
  added_at timestamptz not null default now()
);
create index on public.question_bank (owner_id, added_at desc);

create table public.extracted_questions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.uploaded_documents(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  position real not null, number int not null, test_no int not null default 0,
  body text not null default '', options jsonb not null default '[]', answer text,
  image_path text, image_w int, image_h int, shared_path text, shared_w int, shared_h int,
  crop_confidence real not null default 1, text_confidence real not null default 1,
  warnings text[] not null default '{}', analysis jsonb,
  status text not null default 'bekliyor' check (status in ('bekliyor','onaylandi')),
  question_id uuid references public.questions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.extracted_questions (document_id, position);
create table public.question_crop_regions (
  id uuid primary key default gen_random_uuid(),
  extracted_id uuid not null references public.extracted_questions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  page_no int not null, x real not null, y real not null, w real not null check (w > 0), h real not null check (h > 0),
  position int not null default 0, shared boolean not null default false
);
create index on public.question_crop_regions (extracted_id);

/* ---------- Sınavlar ve kitapçıklar ---------- */
create table public.examinations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  grade smallint, subject text, duration_min int,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.examinations (owner_id, updated_at desc);
create table public.examination_questions (
  exam_id uuid not null references public.examinations(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  position int not null, points numeric(6,2) not null default 0,
  fixed boolean not null default false, group_key text,
  primary key (exam_id, question_id)
);
create index on public.examination_questions (question_id);
create table public.examination_booklets (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.examinations(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  code char(1) not null check (code in ('A','B','C','D')), seed int not null,
  created_at timestamptz not null default now(), unique (exam_id, code)
);
create table public.booklet_questions (
  booklet_id uuid not null references public.examination_booklets(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  position int not null, question_id uuid references public.questions(id) on delete set null,
  option_order text not null default '', answer text not null default '',
  primary key (booklet_id, position)
);

/* ---------- P1 altyapısı: online sınav, optik, raporlar ---------- */
create table public.online_examinations (
  id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.examinations(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  code text not null unique, password_hash text, starts_at timestamptz, ends_at timestamptz, duration_min int,
  shuffle_questions boolean not null default false, shuffle_options boolean not null default false,
  status text not null default 'taslak' check (status in ('taslak','yayinda','kapali')), created_at timestamptz not null default now()
);
create table public.examination_participants (
  id uuid primary key default gen_random_uuid(), online_exam_id uuid references public.online_examinations(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null, student_no text, class_name text, token_hash text unique,
  started_at timestamptz, finished_at timestamptz, created_at timestamptz not null default now()
);
create table public.examination_answers (
  participant_id uuid not null references public.examination_participants(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  answer text, score numeric(6,2), answered_at timestamptz not null default now(), primary key (participant_id, question_id)
);
create table public.optical_forms (
  id uuid primary key default gen_random_uuid(), exam_id uuid references public.examinations(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade, layout jsonb not null, created_at timestamptz not null default now()
);
create table public.optical_scans (
  id uuid primary key default gen_random_uuid(), form_id uuid not null references public.optical_forms(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade, path text, reading jsonb, confidence real,
  status text not null default 'bekliyor', created_at timestamptz not null default now()
);
create table public.examination_results (
  id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.examinations(id) on delete cascade,
  participant_id uuid references public.examination_participants(id) on delete cascade, scan_id uuid references public.optical_scans(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  correct int not null default 0, wrong int not null default 0, blank int not null default 0, score numeric(6,2), created_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.examinations(id) on delete cascade, kind text not null, data jsonb not null default '{}', created_at timestamptz not null default now()
);
create index on public.online_examinations (exam_id);
create index on public.online_examinations (owner_id);
create index on public.examination_participants (online_exam_id);
create index on public.examination_results (exam_id);
create index on public.optical_scans (form_id);

/* ---------- Sistem ---------- */
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, body text not null default '', href text, read_at timestamptz, created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
create table public.activity_logs (
  id bigint generated always as identity primary key, user_id uuid references public.profiles(id) on delete set null,
  category text not null check (category in ('guvenlik','hata','yonetim','odeme')), action text not null,
  detail jsonb not null default '{}', created_at timestamptz not null default now()
);
create index on public.activity_logs (category, created_at desc);
create table public.system_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table public.rate_limits (key text not null, window_start timestamptz not null, hits int not null default 1, primary key (key, window_start));
create table public.guest_sessions (
  id uuid primary key default gen_random_uuid(), token_hash text not null unique, ip_hash text not null,
  file_name text, mime text, file bytea, params jsonb not null default '{}',
  job_id uuid, result jsonb, claimed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '24 hours'
);
create table public.guest_images (
  guest_id uuid not null references public.guest_sessions(id) on delete cascade, idx int not null, data bytea not null, primary key (guest_id, idx)
);
alter table public.background_jobs add foreign key (guest_id) references public.guest_sessions(id) on delete cascade;

do $$ declare t text; begin
  foreach t in array array['profiles','teacher_settings','plans','credit_balances','ai_providers','questions','examinations','system_settings'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;
