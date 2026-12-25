-- Okul öncesi öğretmenleri için ayrı çalışma alanı.
alter table public.teacher_settings add column teacher_type text not null default 'genel' check (teacher_type in ('genel','okul_oncesi')),
  add column preschool jsonb not null default '{}' check (jsonb_typeof(preschool) = 'object' and length(preschool::text) < 20000);
grant update (teacher_type, preschool) on public.teacher_settings to authenticated;

-- Bütün üretimler tek tabloda: etkinlik, materyal, çalışma kağıdı, plan, hikâye, oyun, pano, kes-yapıştır, paket, veli mesajı.
create table public.preschool_materials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('etkinlik','materyal','calisma','hafta','gunluk','hikaye','oyun','pano','kes','paket','veli')),
  title text not null check (length(title) between 1 and 200),
  theme text not null default '', age text not null default '48-60' check (age in ('36-48','48-60','60-72')),
  status text not null default 'taslak' check (status in ('taslak','hazir')),
  favorite boolean not null default false,
  parent_id uuid references public.preschool_materials(id) on delete cascade, position int not null default 0,
  source text check (length(source) <= 120), params jsonb not null default '{}', doc jsonb not null check (length(doc::text) < 6000000),
  plan_date date, ai boolean not null default false, version int not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.preschool_materials (owner_id, updated_at desc) where parent_id is null;
create index on public.preschool_materials (parent_id, position);
create index on public.preschool_materials (owner_id, plan_date) where plan_date is not null;
create table public.preschool_children (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 80), birth_month date, note text not null default '' check (length(note) <= 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, owner_id)
);
create index on public.preschool_children (owner_id, name);
create table public.preschool_observations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  child_id uuid not null, area text not null check (area in ('bilissel','dil','motor','sosyal','ozbakim')),
  observed_on date not null default current_date, note text not null check (length(note) between 1 and 3000), level text check (level in ('gozlendi','destekle','henuz')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (child_id, owner_id) references public.preschool_children(id, owner_id) on delete cascade
);
create index on public.preschool_observations (child_id, observed_on desc);
create table public.preschool_notes (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 1000), done boolean not null default false, created_at timestamptz not null default now()
);
create index on public.preschool_notes (owner_id, created_at desc);
do $$ declare t text; begin
  foreach t in array array['preschool_materials','preschool_children','preschool_observations','preschool_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy sahip on public.%I for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_active_user())) with check (owner_id = (select auth.uid()) and (select public.is_active_user()))', t);
  end loop;
  foreach t in array array['preschool_materials','preschool_children','preschool_observations'] loop execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t); end loop;
end $$;
-- Bir parça yalnızca aynı öğretmenin paketine ya da planına bağlanabilir.
create or replace function public.preschool_parent_ok() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (select 1 from public.preschool_materials p where p.id = new.parent_id and p.owner_id = new.owner_id and p.parent_id is null and p.kind in ('paket','hafta')) then raise exception 'Geçersiz üst kayıt'; end if;
  return new;
end $$;
revoke all on function public.preschool_parent_ok() from public, anon, authenticated;
create trigger ust before insert or update of parent_id, owner_id on public.preschool_materials for each row execute function public.preschool_parent_ok();

-- Özel günler: tarih kuralları yönetim panelinden değiştirilebilir.
-- kural: {"t":"gun","ay":4,"gun":23,"sure":1} | {"t":"hafta","ay":5,"kacinci":2,"haftagunu":0} | {"t":"tarih","gun":"2026-09-14","sure":5}
create table public.special_days (
  code text primary key check (code ~ '^[a-z0-9-]{2,40}$'), name text not null check (length(name) between 2 and 120), rule jsonb not null,
  description text not null default '', ideas jsonb not null default '{}', theme text not null default '', figure text not null default 'yildiz', active boolean not null default true, position int not null default 0
);
-- Yalnızca yöneticinin resmî kaynaktan girdiği kazanımlar; uydurma kayıt eklenmez.
create table public.preschool_objectives (
  id uuid primary key default gen_random_uuid(), area text not null check (length(area) between 1 and 120), code text not null default '' check (length(code) <= 60),
  body text not null check (length(body) between 3 and 600), source text not null check (length(source) between 3 and 300), active boolean not null default true, created_at timestamptz not null default now()
);
create index on public.preschool_objectives (area, code);
alter table public.special_days enable row level security; alter table public.preschool_objectives enable row level security;
revoke all on public.special_days, public.preschool_objectives from anon, authenticated;
grant select on public.special_days, public.preschool_objectives to authenticated;
create policy oku on public.special_days for select to authenticated using (active); create policy oku on public.preschool_objectives for select to authenticated using (active);

-- Tarihlerin kaynağı: MEB Belirli Gün ve Haftalar Çizelgesi (Sosyal Etkinlikler Yönetmeliği ek-8).
insert into public.special_days (code, name, rule, description, ideas, theme, figure, position) values
('ilkogretim','İlköğretim Haftası','{"t":"hafta","ay":9,"kacinci":3,"haftagunu":1,"sure":5}','Okulun ve öğrenmenin sevincini paylaştığımız hafta. Eylül ayının üçüncü haftasında kutlanır.','{"etkinlik":["Okul turu: Okulun bölümlerini gezip görevlilerle tanışın.","İlk gün anısı: Her çocuk okulda en sevdiği yeri anlatsın."],"sanat":"El izlerinden “Hoş geldik” ağacı yapın.","oyun":"Adını söyle, topu at: Topu tutan adını ve sevdiği bir şeyi söyler.","aile":"Aileler kendi ilk okul gününden bir anıyı ya da fotoğrafı paylaşsın."}','okul','okul',1),
('hayvanlari-koruma','Hayvanları Koruma Günü','{"t":"gun","ay":10,"gun":4}','Hayvanların haklarını ve onlara nasıl iyi davranacağımızı konuştuğumuz gün.','{"etkinlik":["Mama ve su köşesi: Geri dönüşüm kaplarından su kabı hazırlayıp bahçeye koyun.","Dostuma söz: Her çocuk hayvanlar için bir söz versin."],"sanat":"El izinden pati afişi hazırlayın.","oyun":"Yuvana koş: Müzik durunca her hayvan kendi yuvasına gider.","aile":"Ailece kapının önüne bir kap su bırakın, fotoğrafını paylaşın."}','hayvanlar','kopek',2),
('cumhuriyet','29 Ekim Cumhuriyet Bayramı','{"t":"gun","ay":10,"gun":29}','Cumhuriyetin ilan edildiği günü bayram olarak kutluyoruz.','{"etkinlik":["Bayram halkası: Birlikte karar vermenin ne demek olduğunu küçük bir oylamayla yaşayın.","Şarkı ve şiir saati: Kısa bir bayram şarkısı öğrenin."],"sanat":"Kırmızı ve beyaz kâğıtlardan zincir süs yapın.","oyun":"Kırmızı beyaz: Söylenen renkteki çembere girilir.","aile":"Evinizin penceresini birlikte süsleyin."}','okul','turk-bayragi',3),
('cocuk-haklari','Dünya Çocuk Hakları Günü','{"t":"gun","ay":11,"gun":20}','Her çocuğun oyun oynama, öğrenme, korunma ve fikrini söyleme hakkı vardır.','{"etkinlik":["Hak kartları: Oyun, sağlık, eğitim ve aile resimlerini konuşun.","Bugün ben karar veriyorum: Günün oyununu çocuklar oylayarak seçsin."],"sanat":"Dünyanın çevresine el ele çocuklar yapıştırın.","oyun":"Herkese yer var: Azalan minderlerde herkes birbirine yer açar.","aile":"Çocuğunuzun bugün bir aile kararına katılmasını sağlayın."}','okul','kiz-cocuk',4),
('ogretmenler','Öğretmenler Günü','{"t":"gun","ay":11,"gun":24}','Öğretmenlerimize sevgimizi ve teşekkürümüzü söylediğimiz gün.','{"etkinlik":["Öğretmen koltuğu: Çocuklar sırayla öğretmen olup bir oyun öğretsin.","Teşekkür turu: Okuldaki bütün çalışanlara teşekkür edin."],"sanat":"Parmak baskısıyla çiçek kartı yapın.","oyun":"Öğretmenim diyor ki: Yalnızca “öğretmenim diyor ki” ile başlayan yönergeler yapılır.","aile":"Aileler kendi öğretmenini çocuğuna anlatsın."}','okul','cicek',5),
('yerli-mali','Yerli Malı Haftası','{"t":"gun","ay":12,"gun":12,"sure":7}','Tutum, Yatırım ve Türk Malları Haftası. Ülkemizde yetişen ürünleri tanır, tutumlu olmayı konuşuruz.','{"etkinlik":["Lezzet haritası: Ürünlerin nerede yetiştiğini basit bir haritada gösterin.","Musluğu kapat: Gün boyu israf etmediğimiz şeyleri çeteleyle sayın."],"sanat":"Meyve baskısıyla sofra örtüsü hazırlayın.","oyun":"Pazar yeri: Alıcı ve satıcı olup istediğini rengini söyleyerek iste.","aile":"Evde sevdiğiniz yerli bir ürünü çocuğunuzla birlikte hazırlayıp gönderin."}','beslenme','uzum',6),
('su','Dünya Su Günü','{"t":"gun","ay":3,"gun":22}','Suyun canlılar için önemini ve suyu dikkatli kullanmayı konuştuğumuz gün.','{"etkinlik":["Damlanın yolculuğu: Buluttan denize giden damlayı canlandırın.","Kaç bardak: Diş fırçalarken açık kalan musluktan ne kadar su aktığını kapta görün."],"sanat":"Renkli buzlarla resim yapın.","oyun":"Su taşıma: Süngerle taşınan suyla kap doldurulur.","aile":"Evde su dedektifi olun, damlatan muslukları bulun."}','doga','damla',7),
('orman','Orman Haftası','{"t":"gun","ay":3,"gun":21,"sure":6}','Ormanları tanıdığımız, fidan dikmenin ve ağaçları korumanın önemini konuştuğumuz hafta (21-26 Mart).','{"etkinlik":["Ağaca sarıl: Bahçedeki bir ağacı seçip hafta boyu gözleyin.","Tohum ekiyoruz: Her çocuk kendi saksısını hazırlasın."],"sanat":"Ağaç kabuğu dokusunu pastel boyayla kâğıda çıkarın.","oyun":"Ağaç ol: Rüzgâr, yağmur ve güneş komutlarında ağaç gibi hareket edin.","aile":"Ailece bir fidan ya da çiçek dikin."}','doga','agac',8),
('23-nisan','23 Nisan Ulusal Egemenlik ve Çocuk Bayramı','{"t":"gun","ay":4,"gun":23}','Atatürk’ün bütün dünya çocuklarına armağan ettiği bayram.','{"etkinlik":["Çocuk meclisi: Çocuklar sınıf için bir karar önerip oylasın.","Dünya çocukları: Farklı ülkelerden selamlaşma biçimlerini öğrenin."],"sanat":"Kâğıt tabaktan bayram rüzgârgülü yapın.","oyun":"Balonu düşürme: Halka olup balonu havada tutun.","aile":"Çocuğunuzla bayram kıyafetini ya da süsünü birlikte hazırlayın."}','okul','turk-bayragi',9),
('anneler','Anneler Günü','{"t":"hafta","ay":5,"kacinci":2,"haftagunu":0}','Annelerimize ve bize bakan, emek veren büyüklerimize teşekkür ettiğimiz gün. Aile yapısı farklı çocuklar için “sevdiğim büyüğüm” ifadesini kullanabilirsiniz.','{"etkinlik":["Seni seviyorum çünkü: Çocukların cümlelerini yazın.","Birlikte çay saati: Oyuncaklarla konuk ağırlama oyunu oynayın."],"sanat":"El izinden çiçek demeti kartı yapın.","oyun":"Yavrusunu bul: Anne ve yavru hayvan kartları eşleştirilir.","aile":"Çocuğunuzla birlikte geçirdiğiniz yarım saatin resmini çizmesini isteyin."}','okul','anne',10),
('babalar','Babalar Günü','{"t":"hafta","ay":6,"kacinci":3,"haftagunu":0}','Babalarımıza ve bize bakan, emek veren büyüklerimize teşekkür ettiğimiz gün. Aile yapısı farklı çocuklar için “sevdiğim büyüğüm” ifadesini kullanabilirsiniz.','{"etkinlik":["En iyi yaptığımız şey: Birlikte yapılan bir işi canlandırın.","Alet çantası: Tamir oyununda güvenli oyuncak aletler kullanın."],"sanat":"Kâğıttan gömlek ve kravat kartı hazırlayın.","oyun":"Taşıma yarışı: Eşler balonu ellerini kullanmadan taşır.","aile":"Birlikte basit bir tamir ya da yemek yapın."}','okul','baba',11);

-- Kayıtta seçilen öğretmen türü
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  insert into public.profiles (id, email, full_name)
    values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 120));
  insert into public.teacher_settings (user_id, teacher_type) values (new.id, case when new.raw_user_meta_data->>'teacher_type' = 'okul_oncesi' then 'okul_oncesi' else 'genel' end);
  insert into public.subscriptions (user_id, plan_code) values (new.id, 'ucretsiz');
  select monthly_credits into c from public.plans where code = 'ucretsiz';
  insert into public.credit_balances (user_id, plan_credits, period_end) values (new.id, coalesce(c, 0), now() + interval '1 month');
  insert into public.credit_transactions (user_id, kind, plan_delta, key, description) values (new.id, 'plan', coalesce(c, 0), 'baslangic:' || new.id, 'Ücretsiz plan kredisi');
  return new;
end $$;

-- Modül başına ayrı yapay zekâ görevi (model ataması yönetim panelinden)
alter table public.ai_task_models drop constraint ai_task_models_task_check;
insert into public.ai_task_models (task) values ('oo_etkinlik'),('oo_hafta'),('oo_hikaye'),('oo_calisma'),('oo_oyun'),('oo_veli') on conflict do nothing;
alter table public.ai_task_models add constraint ai_task_models_task_check check (task in ('soru_uretimi','gorsel_analiz','dogrulama','oo_etkinlik','oo_hafta','oo_hikaye','oo_calisma','oo_oyun','oo_veli'));
alter table public.background_jobs drop constraint background_jobs_type_check;
alter table public.background_jobs add constraint background_jobs_type_check check (type in ('pdf_analiz','soru_uretimi','gorsel_metin','okul_oncesi'));
