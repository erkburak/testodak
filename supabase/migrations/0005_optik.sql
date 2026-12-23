-- Optik form: basılan formun ve cevap anahtarının kopyası, taranan kâğıtlar, puanlar.
alter table public.optical_forms drop constraint optical_forms_exam_id_fkey;
alter table public.optical_forms
  add constraint optical_forms_exam_id_fkey foreign key (exam_id) references public.examinations(id) on delete set null,
  add title text not null default '', add grade smallint, add subject text,
  -- Kâğıttaki şeritte basılı form numarası (22 bit; son 2 bit yaprak sırasına ayrılır)
  add kod int not null default 0 check (kod >= 0 and kod < 4194304), add updated_at timestamptz not null default now();
create unique index optik_kod on public.optical_forms (kod) where kod > 0;
create index on public.optical_forms (owner_id);
alter table public.optical_scans
  add student_no text, add student_name text, add class_name text, add manual jsonb not null default '{}',
  add constraint optik_durum check (status in ('bekliyor','tamam'));
create index on public.optical_scans (owner_id, student_no);

-- Sınav silinse de uygulanmış optik sonuçlar kalır. Online sonuçlar katılımcıyla birlikte silinmeye devam eder.
alter table public.examination_results alter exam_id drop not null;
alter table public.examination_results drop constraint examination_results_exam_id_fkey, drop constraint examination_results_scan_id_fkey;
alter table public.examination_results
  add constraint examination_results_exam_id_fkey foreign key (exam_id) references public.examinations(id) on delete set null,
  add constraint examination_results_scan_id_fkey foreign key (scan_id) references public.optical_scans(id) on delete cascade;
create unique index sonuc_tarama on public.examination_results (scan_id);
drop trigger ust_sahip on public.examination_results;
create trigger ust_sahip before insert or update on public.examination_results for each row execute function public.check_parent_owner('exam_id', 'examinations', 'participant_id', 'examination_participants', 'scan_id', 'optical_scans');

update public.plans set limits = limits || jsonb_build_object('optik', code <> 'ucretsiz');
update public.plans set features = array_append(features, 'Optik form ve kamerayla okuma') where code = 'ogretmen_pro' and not ('Optik form ve kamerayla okuma' = any(features));
