import { describe, expect, it } from "vitest";
import { headCoz, headSayfasi } from "@/lib/head-kodu";
const ADS = `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-ORNEK1"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>`;
describe("head kodu", () => {
  it("Google Ads kodunu sırasıyla ayırır", () => { const r = headCoz(ADS); expect(r.hata).toBeUndefined(); expect(r.scripts).toHaveLength(2); expect(r.scripts[0].attrs).toEqual({ async: "", src: "https://www.googletagmanager.com/gtm.js?id=GTM-ORNEK1" }); expect(r.scripts[1].kod).toContain("gtag('js', new Date());"); });
  it("yorumları atar, doğrulama etiketini alır", () => { const r = headCoz(`<!-- Google tag --><meta name="google-site-verification" content="a>b" />${ADS}`); expect(r.metalar).toEqual([{ name: "google-site-verification", content: "a>b" }]); expect(r.scripts).toHaveLength(2); });
  it("başka adresleri ve benzer görünen alan adlarını reddeder", () => { for (const s of ["https://kotu.example/x.js", "https://googletagmanager.com.kotu.example/x.js", "https://kotugoogletagmanager.com/x.js", "http://www.googletagmanager.com/gtm.js", "//www.googletagmanager.com/gtm.js", ""]) expect(headCoz(`<script src="${s}"></script>`).hata, s).toMatch(/Yalnızca Google/); });
  it("eksik, noscript ve başka etiketleri reddeder", () => { for (const s of ["<script>var a = 1;", "GTM-ORNEK1", `<noscript><iframe src="https://www.googletagmanager.com/ns.html"></iframe></noscript>`, `<img src=x onerror=alert(1)>`, `<meta http-equiv="refresh" content="0">`, `<script src="https://www.google.com/a.js" onload="x()"></script>`]) expect(headCoz(s).hata, s).toBeTruthy(); });
  it("boş kod hatasızdır", () => expect(headCoz("")).toEqual({ scripts: [], metalar: [] }));
  it("panel, sınav ve şifre sayfalarında çalışmaz", () => { for (const p of ["/panel", "/anaokulu", "/yonetim/ayarlar", "/sinav", "/sinav/ABC", "/sifre-yenile", "/giris"]) expect(headSayfasi(p), p).toBe(false); for (const p of ["/", "/kayit", "/hos-geldin", "/okul-oncesi/"]) expect(headSayfasi(p), p).toBe(true); });
});
