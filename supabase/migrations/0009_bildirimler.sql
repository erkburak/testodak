-- Yönetimin gönderdiği bildirimler. Öğretmene ulaşan kopyalar notifications içindedir; duyuru silinince onlar da gider.
create table public.announcements (
  id uuid primary key default gen_random_uuid(), title text not null check (length(title) between 1 and 120), body text not null default '' check (length(body) <= 1000),
  href text, audience text not null, recipients int not null default 0,
  created_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
alter table public.notifications add announcement_id uuid references public.announcements(id) on delete cascade;
create index on public.notifications (announcement_id) where announcement_id is not null;
-- Çıktılarda Testodak ibaresi hiçbir pakette yok; ücretli paketlerin farkı logo ve filigran.
update public.plans set features = array_replace(features, 'Kendi logonuz, Testodak ibaresi yok', 'PDF’lerde kendi logonuz ve filigranınız');
