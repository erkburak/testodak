/** Çıktılarda hiçbir pakette Testodak ibaresi yoktur; "filigransiz" anahtarı öğretmenin kendi logo ve filigranını açar. */
/** Paket sınırlarının tek tanımı: fiyat tablosu, yönetim formu ve sunucu denetimi buradan okur. Sayılarda 0 = sınırsız. */
export interface PlanLimits { maks_soru: number; aylik_sinav: number; optik_depo: number; online_katilimci: number; online_esz: number; maks_pdf_sayfa: number; gelismis: boolean; online: boolean; optik: boolean; kitapcik: boolean; filigransiz: boolean; filigran_sil: boolean; rapor: boolean }
type Anahtar<T> = { [K in keyof PlanLimits]: PlanLimits[K] extends T ? K : never }[keyof PlanLimits];
export type SayiSinir = Anahtar<number>; export type AcikSinir = Anahtar<boolean>;
/** gerek: bu özellik kapalıysa satırın sınırı anlamsızdır, tabloda çarpı görünür. */
export type Satir = { ad: string; bilgi?: string } & ({ tur: "sayi"; k: SayiSinir; enAz?: number; enCok?: number; gerek?: AcikSinir } | { tur: "acik"; k: AcikSinir });
export const SATIRLAR: Satir[] = [
  { tur: "sayi", k: "maks_soru", ad: "Test başına soru limiti", enAz: 1, enCok: 200 },
  { tur: "sayi", k: "aylik_sinav", ad: "Aylık test hazırlama limiti" },
  { tur: "sayi", k: "optik_depo", ad: "Optik okuyucu form depolama kapasitesi", bilgi: "Hesabınızda aynı anda saklanabilen, okutulmuş öğrenci kâğıdı sayısı. Eski bir formu ya da kâğıdı sildiğinizde yer açılır.", gerek: "optik" },
  { tur: "sayi", k: "online_katilimci", ad: "Online test katılımcı limiti", bilgi: "Bir online teste katılabilecek öğrenci sayısı.", gerek: "online" },
  { tur: "sayi", k: "online_esz", ad: "Eş zamanlı online test limiti", bilgi: "Aynı anda açık ya da başlama saatini bekleyen online test sayısı. Kapanan testler sayılmaz.", gerek: "online" },
  { tur: "acik", k: "gelismis", ad: "Gelişmiş test ayarları", bilgi: "Online testte sınav şifresi, soruları karıştırma ve şıkları karıştırma." },
  { tur: "acik", k: "kitapcik", ad: "A/B/C/D kitapçıkları" },
  { tur: "acik", k: "rapor", ad: "PDF ve Excel raporları" },
  { tur: "acik", k: "filigransiz", ad: "PDF’lerde kendi logonuz ve filigranınız" },
  { tur: "acik", k: "filigran_sil", ad: "Sorulardan filigran silme", bilgi: "Kırptığınız sorunun arkasındaki yayın adı, logo gibi baskıları bulur ve yazıya dokunmadan siler." },
  { tur: "sayi", k: "maks_pdf_sayfa", ad: "Yapay zekâya verilebilen kaynak sayfası", enAz: 1, enCok: 200 },
];
export const sayi = (n: number) => (n ? n.toLocaleString("tr-TR") : "Sınırsız");
