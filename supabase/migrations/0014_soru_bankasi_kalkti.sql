-- Soru bankası arayüzden ve koddan kalktı; yerini taslaklar aldı. Eski question_bank kayıtlarına dokunulmaz.
update public.plans set features = array_replace(features, 'Kişisel soru bankası', 'Taslak kaydetme ve sonradan düzenleme') where 'Kişisel soru bankası' = any(features);
