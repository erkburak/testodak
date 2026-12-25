import { describe, expect, it } from "vitest";
import { izinOner, kodCoz, sayfada } from "@/lib/site-kodlari";
const ADS = `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-ORNEK1"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>`, TAWK = `<!--Start of Tawk.to Script-->
<script type="text/javascript">
var Tawk_API=Tawk_API||{}, Tawk_LoadStart=new Date();
(function(){
var s1=document.createElement("script"),s0=document.getElementsByTagName("script")[0];
s1.src='https://embed.tawk.to/ORNEK/1';
s0.parentNode.insertBefore(s1,s0);
})();
</script>
<!--End of Tawk.to Script-->`;
describe("site kodları", () => {
  it("Google kodunu sırasıyla ayırır", () => { const r = kodCoz(ADS); expect(r.hata).toBeUndefined(); expect(r.hizmetler).toEqual(["Google"]); expect(r.scripts).toHaveLength(2); expect(r.scripts[0].attrs).toEqual({ async: "", src: "https://www.googletagmanager.com/gtm.js?id=GTM-ORNEK1" }); expect(r.scripts[1].kod).toContain("gtag('js', new Date());"); });
  it("Tawk.to'yu tanır, çerez izni yalnızca ölçüm kodlarında önerilir", () => { const r = kodCoz(TAWK); expect(r.hata).toBeUndefined(); expect(r.hizmetler).toEqual(["Tawk.to"]); expect(izinOner(r)).toBe(false); expect(izinOner(kodCoz(ADS))).toBe(true); });
  it("yorum ve noscript bölümünü atar, doğrulama etiketini alır", () => { const r = kodCoz(`<!-- a --><meta name="google-site-verification" content="a>b" />${ADS}<noscript><img src="https://www.facebook.com/tr?id=1" /></noscript>`); expect(r.metalar).toEqual([{ name: "google-site-verification", content: "a>b" }]); expect(r.scripts).toHaveLength(2); });
  it("tanınmayan ve benzer görünen adresleri reddeder", () => { for (const s of ["https://kotu.example/x.js", "https://embed.tawk.to.kotu.example/x.js", "https://kotugoogletagmanager.com/x.js", "http://embed.tawk.to/x.js", "//embed.tawk.to/x.js", ""]) expect(kodCoz(`<script src="${s}"></script>`).hata, s).toBeTruthy(); expect(kodCoz(`<script>s.src="//kotu.example/x.js"</script>`).hata).toMatch(/kotu\.example/); });
  it("eksik kodu ve başka etiketleri reddeder", () => { for (const s of ["", "<script>var a = 1;", "GTM-ORNEK1", `<img src=x onerror=alert(1)>`, `<meta http-equiv="refresh" content="0">`, `<script src="https://www.google.com/a.js" onload="x()"></script>`]) expect(kodCoz(s).hata, s).toBeTruthy(); });
  it("seçilen sayfalarda çalışır, yönetimde hiçbir zaman çalışmaz", () => {
    const t = (yer: Parameters<typeof sayfada>[0]) => ["/", "/kayit", "/giris", "/panel/hesap", "/anaokulu", "/sinav/ABC", "/yonetim", "/yonetim/ayarlar"].filter((p) => sayfada(yer, p));
    expect(t("hepsi")).toEqual(["/", "/kayit", "/giris", "/panel/hesap", "/anaokulu", "/sinav/ABC"]); expect(t("sinavsiz")).toEqual(["/", "/kayit", "/giris", "/panel/hesap", "/anaokulu"]); expect(t("tanitim")).toEqual(["/", "/kayit"]);
  });
});
