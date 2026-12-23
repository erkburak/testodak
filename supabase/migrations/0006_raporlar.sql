-- Rapor çıktıları (PDF/Excel) plan ayarı ve öğretmene göre hızlı arama
create index on public.examination_participants (owner_id);
create index on public.examination_results (owner_id);
create index on public.optical_forms (exam_id);
update public.plans set limits = limits || jsonb_build_object('rapor', code <> 'ucretsiz');
update public.plans set features = array_append(features, 'PDF ve Excel başarı raporları') where code = 'ogretmen_pro' and not ('PDF ve Excel başarı raporları' = any(features));
