-- Online sınav: yayın anındaki soruların kopyası, otomatik kayıt, puanlama.
alter table public.online_examinations
  add title text not null default '', add questions jsonb not null default '[]', add grade smallint, add subject text,
  add show_result text not null default 'puan' check (show_result in ('yok','puan','cevaplar')),
  add ask_no boolean not null default true, add ask_class boolean not null default true, add updated_at timestamptz not null default now(),
  add check (ends_at is null or starts_at is null or ends_at > starts_at);
create table public.online_exam_images (
  online_exam_id uuid not null references public.online_examinations(id) on delete cascade, idx int not null,
  owner_id uuid not null references public.profiles(id) on delete cascade, mime text not null, data bytea not null, primary key (online_exam_id, idx)
);
alter table public.online_exam_images enable row level security;
revoke all on public.online_exam_images from anon, authenticated;
grant select, insert, delete on public.online_exam_images to authenticated;
create policy sahip on public.online_exam_images for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_active_user())) with check (owner_id = (select auth.uid()) and (select public.is_active_user()));
create trigger ust_sahip before insert or update on public.online_exam_images for each row execute function public.check_parent_owner('online_exam_id', 'online_examinations');

alter table public.examination_participants
  add seed int not null default 0, add last_seen_at timestamptz, add finished_by text check (finished_by in ('ogrenci','sure','ogretmen')),
  add resume_hash text, add resume_until timestamptz, add late_answers jsonb, add late_at timestamptz;
create unique index katilimci_numara on public.examination_participants (online_exam_id, lower(student_no)) where student_no is not null;

-- Öğretmen soruyu bankasından silse de öğrencinin cevabı kalır; soru, yayın kopyasında durur.
alter table public.examination_answers drop constraint examination_answers_question_id_fkey;
alter table public.examination_answers add seq bigint not null default 0, add manual boolean not null default false;
drop trigger ust_sahip on public.examination_answers;
create trigger ust_sahip before insert or update on public.examination_answers for each row execute function public.check_parent_owner('participant_id', 'examination_participants');

alter table public.examination_results add partial int not null default 0, add pending int not null default 0, add max_score numeric(8,2) not null default 0;
create unique index sonuc_katilimci on public.examination_results (participant_id);

update public.plans set limits = limits || jsonb_build_object('online', code <> 'ucretsiz');
update public.plans set features = array_append(features, 'Online sınav ve otomatik puanlama') where code = 'ogretmen_pro' and not ('Online sınav ve otomatik puanlama' = any(features));
