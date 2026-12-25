-- Öğretmenin filigran silme uyarısını kabul ettiği an. Bir kez sorulur; kabul edilmeden sunucu filigran silmez.
alter table public.teacher_settings add column watermark_ack_at timestamptz;
grant update (watermark_ack_at) on public.teacher_settings to authenticated;
