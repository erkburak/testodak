# Testodak

Öğretmenler için PDF'ten soru ayırma, soru bankası ve sınav hazırlama platformu. Next.js 16, TypeScript, Tailwind 4, Supabase.

## Durum

| Alan | Durum |
| --- | --- |
| PDF/görsel analizi, soru başına kırpma, elle düzeltme | Çalışıyor, gerçek sınav PDF'leriyle sınandı |
| Sınav Kağıdı Hazırla: birden çok PDF/JPG tarayıcıda anında açılır, öğretmen işaretler, boşluklar kırpılır, sorular sıralanır, kâğıt oluşur (AI ve sunucu işlemi gerektirmez) | Çalışıyor |
| Soru düzenleme: silgi, yazı ekleme (7 yazı tipi, punto, kalın/italik, renk), geri alma; ilk hâl saklanır | Çalışıyor |
| Sorulardan filigran silme (tek soru, dokunarak ya da toplu; ücretli paketler, `filigran_sil` sınırı, göç `0011`; ilk kullanımda bir kez onaylanan uyarı, göç `0012`) | Çalışıyor, gerçek sınav PDF'leriyle ölçüldü |
| Sınav taslağı (`exam_drafts`, göç `0013`): sorular, sayfadaki yerleri ve bütün seçimler hesapta, PDF öğretmenin tarayıcısında saklanır; başka cihazda PDF yeniden seçilir. Aynı çalışmadan yeniden hazırlanan kâğıt aynı sınavı günceller (online ya da optik formu varsa yeni sınav açılır) | Çalışıyor |
| Sınav Kağıdı Hazırla içinde "Soruları bul": soruları tarayıcıda bulur, cevap anahtarını eşleştirir; taranmış sayfalar tarayıcıda Türkçe OCR ile okunur | Çalışıyor |
| Resmî yazılı başlığı (eğitim yılı, okul, sınıf, ders, dönem, sınav türü; AD-SOYAD, PUAN, NUMARA) ve düzenlenebilir diğer başlık biçimleri | Çalışıyor |
| Soru boşluğu: toplu ya da soruya özel 15–50 mm ya da özel ölçü (1–200 mm), PDF’te yazıdan yazıya ölçülür (`tests/bosluk.test.ts`) | Çalışıyor |
| Ders Notu Hazırla: PDF ve görselden istenen yerleri işaretleyerek kırpma (AI'sız, tarayıcıda), soru numarasını silme, çerçeve ve başlık ekleme, tek parçayı yazıya çevirme, bölüm düzenleyicisi, 6 şablon, renkli/ekonomik/siyah beyaz gerçek PDF | Çalışıyor |
| Soru bankası, sınav editörü, PDF çıktısı, A/B/C/D kitapçıkları, ZIP | Çalışıyor |
| Kayıt, giriş, aylık AI sorusu hakkı, yönetim paneli | Çalışıyor (yerel ortamda sınandı) |
| AI soru üretimi, görselden metin çıkarma | Kod hazır; **gerçek sağlayıcı anahtarıyla henüz sınanmadı** |
| Google ile giriş | Kod hazır; Supabase'de sağlayıcı açılınca düğme görünür |
| İşlem e-postaları (hoş geldin, ödeme…) | Yalnızca şablonlar hazır; gönderim bağlanmadı |
| Online sınav: kodla katılım, süre, otomatik kayıt ve puanlama, elle değerlendirme, CSV | Çalışıyor (yerel ortamda sınandı; her pakette açık, sınırları pakete göre) |
| Optik form, kamerayla ve toplu okuma, düzeltme, puanlama, CSV | Çalışıyor (yapay bozulmuş görüntülerle sınandı; gerçek baskı ve telefonla denenmeli) |
| Raporlar: sınıf, soru, konu, kazanım, öğrenci gelişimi; PDF, Excel, öğrenci belgeleri | Çalışıyor (yerel ortamda sınandı; dosya indirme ücretli paketlerde açık) |
| Paketler: Ücretsiz (ayda 5 AI sorusu), Pro 99 TL (40), Kurumsal 149 TL (80) | Tanımlı; ödeme bağlanana kadar yönetim panelinden verilir |
| Yönetimden öğretmenlere bildirim (herkese, pakete ya da tek kişiye), okunma sayısı ve geri çekme | Çalışıyor; yalnızca panel içi, e-posta gönderilmez |
| Yönetimden site kodu ekleme (Tawk.to, Google, Meta, Clarity, Hotjar, Yandex); nerede çalışacağı ve çerez izni kod başına seçilir, yönetim panelinde hiçbiri çalışmaz | Çalışıyor; tarayıcıda Tawk.to ve Google ile denendi |
| Paket sınırları (soru, aylık sınav, optik kâğıt, katılımcı, eş zamanlı online sınav, gelişmiş ayarlar) | Çalışıyor; Yönetim > Planlar ekranından değişir, tanımı `src/lib/plan-sinir.ts` |
| iyzico ile ödeme | P1, yapılmadı |
| Kurum yönetimi, ortak soru bankası | P2, yalnızca veritabanı temeli var |

Bilinen sınır: metin içermeyen (taranmış) belgelerde sorular OCR ile bulunur. Bozulmuş bir tarama benzetiminde 10 sorunun 7'si bulundu. Eksikler elle çizilebilir.

## Kurulum

1. `npm install`
2. `.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun.
3. `npm run db:migrate` (eklenen geçişleri sırayla uygular, tekrar çalıştırmak güvenlidir)
4. `npm run dev`
5. Siteden kayıt olun, sonra `npm run yonetici -- eposta@adresiniz` ile yönetici yetkisi verin.
6. **Yönetim > AI sağlayıcıları** ekranından Gemini, OpenAI veya Anthropic anahtarı ekleyin.

## Supabase ayarları

- **Authentication > URL Configuration:** Site URL olarak site adresini, Redirect URLs olarak `https://ALAN/auth/onay**` ve `https://ALAN/sifre-yenile` girin (geliştirme için `http://localhost:3000/auth/onay**` ve `http://localhost:3000/sifre-yenile`).
- **Authentication > Email Templates:** `supabase/templates` altındaki `eposta-dogrulama` (Confirm signup), `sifre-sifirlama` (Reset password) ve `eposta-degistirme` (Change email) dosyalarını yapıştırın.
- **SMTP:** Supabase'in yerleşik e-posta servisi çok sınırlıdır; yayından önce kendi SMTP sağlayıcınızı bağlayın.
- **Google:** Google Cloud'da OAuth istemcisi oluşturun, yönlendirme adresi `https://PROJE.supabase.co/auth/v1/callback`; kimlik bilgilerini Authentication > Providers > Google'a girin.

## Vercel'e yayınlama

1. Projeyi içe aktarın, `.env.example` içindeki değişkenleri ekleyin. `NEXT_PUBLIC_SITE_URL` gerçek alan adı olmalı.
2. Yayından sonra `/api/saglik` adresini açın; veritabanı bağlantısını ve eksik değişkenleri söyler. `vercel.json` işlevleri Supabase projesinin bölgesine (Dublin) yakın çalıştırır.
3. `DATABASE_URL` için Supabase'in **Transaction pooler** adresini (port 6543) kullanın; doğrudan adres yalnızca IPv6'dır.
4. PDF ve AI işleri isteğin ardından aynı fonksiyonda sürer (300 sn'ye kadar). Planınızın bu süreyi desteklediğini doğrulayın. Yarıda kalan işler, durum yoklaması ya da günlük bakım (`vercel.json`) ile toparlanır.

## Mimari

- `src/lib/pdf`: sayfa çizimi (PDF.js), metin/OCR, sütun ve soru sınırı bulma, mürekkep analiziyle kırpma. OpenCV yerine aynı işi yapan bağımsız bir piksel analizi kullanılır.
- `src/lib/ai`: sağlayıcılar, görev bazlı model, yedek model, maliyet kaydı, üretim ve ikinci kez çözdürerek doğrulama.
- `src/lib/jobs.ts`: arka plan işleri, kira süresi, soru hakkı iadesi.
- `src/lib/kirp`: Sınav Kağıdı Hazırla sayfasının tarayıcı tarafı; dosya açma, kırpma, filigran ve gölge ayıklama, yarım çalışmayı cihazda saklama. `sira.ts` görünen sayfayı öne alır, `onizleme.ts` sayfaların küçük görsellerini boş zamanda hazırlar.
- `src/lib/not`: ders notu; `parca` (işaretlenen alanı hazırlama, numara silme, yükleme), `kesim` (satır araları), `model` (belge yapısı), `pdf` (dizgi). Sayfanın tamamı okunmaz; OCR yalnızca öğretmen bir parçada "Yazıya çevir" deyince çalışır.
- `src/lib/exam-pdf`: sınav ve cevap anahtarı PDF'i.
- `supabase/migrations`: şema, RLS, soru hakkı işlevleri (`credit_*`: 1 birim = 1 AI sorusu). Uygulama, kullanıcı verisini `withUser` ile RLS altında okur.
- Arayüz bileşenleri shadcn/ui yaklaşımıyla elde yazılmıştır (`src/components/ui.tsx`).
- Yasal sayfalardaki unvan, adres, e-posta ve güncelleme tarihi `src/components/yasal.tsx` içindedir. Saklama süresi, çerez ya da hizmet sağlayıcı değişirse metinler de güncellenmelidir.
- Kazanımlar boştur; Yönetim > Müfredat ekranından resmî kaynak adresiyle CSV olarak aktarılır.

## Online sınav nasıl çalışır?

- Yayınlanınca soruların ve görsellerin kopyası alınır; sınavı ya da soruyu sonradan değiştirmek açık oturumu etkilemez.
- Öğrenci `/sinav/KOD` adresinden hesap açmadan girer. Doğru cevaplar tarayıcıya yalnızca sınav kapandıktan sonra ve öğretmen izin verdiyse gider.
- Cevaplar hem cihazda hem sunucuda tutulur. Süre bitiminden sonraki 60 saniyeye kadar gelenler kabul edilir; daha geç gelenler öğretmenin onayına düşer.
- Kısa cevap ve boşluk doldurmada beklenen yanıtla birebir aynı olmayanlar yanlış sayılmaz, öğretmene sorulur.
- Cihaz değiştiren öğrenciye öğretmen 15 dakikalık devam kodu verir.

## Optik okuyucu nasıl çalışır?

- Okuma öğretmenin tarayıcısında yapılır; sunucuya cevaplar ve kâğıdın düzleştirilmiş görüntüsü gider. Görüntü öğretmenin özel depo klasöründe durur, form ya da kâğıt silinince silinir.
- Köşe kareleri kâğıdı, üst şerit formu tanır. Şerit sağlama toplamı taşır; başka formun kâğıdı kabul edilmez.
- Silik, taşmış ya da silinti izi olan işaret "belirsiz" sayılır ve öğretmen düzeltmeden sonuca girmez. Çift işaret, öğretmen onaylarsa yanlış sayılır.
- Aşırı kıvrık ya da bulanık kâğıt tahminle okunmaz, reddedilir.
- Kamera yalnızca HTTPS adreste ya da `localhost` üzerinde açılır.
- `scripts/optik-dene.ts` okuyucuyu kıvrık, karanlık, eğik ve bulanık yapay fotoğraflarla ölçer.
- `scripts/filigran-dene.ts` filigran silmeyi `tests/gercek-pdf` içindeki sınavlarda ölçer (kalan iz ve yazı kaybı): `npx tsx --conditions=react-server scripts/filigran-dene.ts <çıktı klasörü> <pdf adı>`.

## Raporlar nasıl hesaplanır?

- Aynı sınavın online oturumları ve optik kâğıtları tek raporda birleşir. Teslim edilmemiş sınavlar ve onaylanmamış kâğıtlar sayılmaz.
- Puanlanmayı bekleyen cevabı olan öğrenci, puanlama bitene kadar ortalamalara katılmaz. Konu ve kazanım başarısı soru puanlarına göre ağırlıklıdır.
- Öğrenciler okul numarasıyla eşleşir; numara yoksa ad ve sınıfa bakılır. Aynı numaraya farklı ad yazılmışsa kayıtlar birleştirilmez.
- Sınav silinince online sonuçları da silinir; optik sonuçlar formla birlikte kalır.

## Okul öncesi alanı

Karşılama ekranında "Okul Öncesi Öğretmeni" seçen kullanıcı `/panel` yerine `/anaokulu` alanına girer (`teacher_settings.teacher_type`). Diğer öğretmenler bu alana ve API'sine erişemez.

- İçerik üretimi yapay zekâsız çalışır: `src/lib/okuloncesi/` altındaki temalar, çizimler ve üreticiler aynı girdiden aynı sayfayı kurar. Ekran önizlemesi ve PDF aynı sahne verisinden çizilir (milimetre ölçülü).
- Yapay zekâ isteğe bağlıdır. Her modülün ayrı istemi vardır (`src/lib/ai/okuloncesi.ts`), sonuç öneri olarak durur ve öğretmen kaydetmeden çalışmaya dönüşmez.
- Resmî MEB kazanımı uydurulmaz. Yönetim, `meb.gov.tr` kaynağıyla girer (`/yonetim/okul-oncesi-kazanim`). Özel günler `/yonetim/ozel-gunler` sayfasından düzenlenir.
- Tablolar `preschool_*` ve `special_days` (göç `0010`); hepsinde RLS açıktır.
- Çizimler [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT) setinden `scripts/okuloncesi-cizim.mjs` ile hazırlanır.
- Yapılmayan: sahne düzenleyicide öğretmenin kendi görselini yüklemesi (yalnızca hazır çizimler).
- Test: `npm run test:okul-oncesi` (yerel ortam açıkken) ve `tests/okuloncesi.test.ts`. Tanıtım görselleri: `npx tsx --conditions=react-server scripts/yerel/oo-tanitim.mts`.

## Testler

```
npm test                 # motor, kitapçık, RLS, soru hakkı ve ders notu testleri
npm run yerel            # geçici yerel PostgreSQL + Supabase taklidi + uygulama
npm run test:optik       # yerel ortam açıkken optik akışı
npm run test:rapor       # yerel ortam açıkken rapor akışı
npm run test:online      # yerel ortam açıkken online sınav akışı
npm run test:not         # yerel ortam açıkken ders notu akışı
npm run test:uctan-uca   # yerel ortam açıkken tüm akış (AI yanıtları sahtedir)
```

Yerel ortam PostgreSQL 17 programlarını ister (`PG_BIN` ile yolu değiştirilebilir) ve uzak veritabanına dokunmaz.
