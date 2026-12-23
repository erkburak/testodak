-- Limitler başlangıç değeridir; yönetici panelinden değiştirilir. Fiyatlar bilinçli olarak boştur.
insert into public.plans (code, name, description, price_monthly, monthly_credits, daily_credit_limit, limits, features, position) values
('ucretsiz','Ücretsiz','Platformu tanımak ve küçük sınavlar için.',0,30,15,'{"maks_sinav":5,"maks_pdf_sayfa":10,"kitapcik":false,"filigransiz":false}',
  array['PDF''ten soru ayırma ve kırpma','Kişisel soru bankası','Temel PDF çıktısı'],1),
('ogretmen_pro','Öğretmen Pro','Düzenli sınav hazırlayan öğretmenler için.',null,600,120,'{"maks_sinav":0,"maks_pdf_sayfa":60,"kitapcik":true,"filigransiz":true}',
  array['Daha yüksek AI kredisi','A/B/C/D kitapçıkları ve ZIP','Logo, filigran ve gelişmiş sayfa düzeni','Sınırsız sınav'],2),
('kurum','Kurum','Okul ve kurslar için çoklu öğretmen.',null,3000,600,'{"maks_sinav":0,"maks_pdf_sayfa":100,"kitapcik":true,"filigransiz":true}',
  array['Öğretmen Pro özelliklerinin tamamı','Kuruma özel kredi havuzu (hazırlanıyor)','Ortak soru bankası (hazırlanıyor)'],3);

insert into public.system_settings (key, value) values
('kredi_maliyetleri', '{"pdf_sayfa":0,"soru_uretimi":1,"gorsel_metin":1}'),
('misafir', '{"acik":true,"gunluk":3,"maks_mb":4,"maks_sayfa":3,"maks_soru":5}'),
('uyari', '{"gunluk_maliyet_usd":10,"kullanici_gunluk_istek":200}');

insert into public.ai_providers (kind, name) values ('gemini','Google Gemini'), ('openai','OpenAI'), ('anthropic','Anthropic Claude');
insert into public.ai_models (provider_id, model_id, display_name, input_usd, output_usd)
  select id, m.a, m.b, m.c, m.d from public.ai_providers, (values
    ('claude-opus-5-6','Claude Opus 5.6',4.0,20.0), ('claude-sonnet-5-6','Claude Sonnet 5.6',2.0,10.0)) as m(a,b,c,d) where kind = 'anthropic';
insert into public.ai_task_models (task) values ('soru_uretimi'), ('gorsel_analiz'), ('dogrulama');

insert into public.grades select g, g || '. sınıf' from generate_series(1, 12) g;
-- Ders adları genel başlangıç listesidir. Konu ve kazanımlar yalnızca resmî kaynaktan içe aktarılır.
insert into public.curriculum_versions (name, active, verified) values ('Başlangıç ders listesi', true, false);
insert into public.subjects (version_id, grade, name, position)
select v.id, g, d.name, d.ord from public.curriculum_versions v, (values
 ('Türkçe',1,8,1),('Türk Dili ve Edebiyatı',9,12,1),('Matematik',1,12,2),('Hayat Bilgisi',1,3,3),('Fen Bilimleri',3,8,4),('Fizik',9,12,4),('Kimya',9,12,5),('Biyoloji',9,12,6),
 ('Sosyal Bilgiler',4,7,7),('T.C. İnkılap Tarihi ve Atatürkçülük',8,8,7),('T.C. İnkılap Tarihi ve Atatürkçülük',12,12,7),('Tarih',9,11,7),('Coğrafya',9,12,8),('Felsefe',10,11,9),
 ('İngilizce',2,12,10),('Din Kültürü ve Ahlak Bilgisi',4,12,11),('Diğer',1,12,99)) as d(name,a,b,ord), generate_series(d.a, d.b) g;
