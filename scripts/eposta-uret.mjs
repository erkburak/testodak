// supabase/templates altındaki Türkçe e-postaları üretir: node scripts/eposta-uret.mjs
import fs from "node:fs";
const page = (title, text, button, href, foot) => `<!doctype html>
<html lang="tr"><body style="margin:0;background:#fafaf6;font-family:Arial,Helvetica,sans-serif;color:#16233b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #e3e3da;border-radius:14px"><tr><td style="padding:32px">
<p style="margin:0 0 24px;font-size:19px;font-weight:bold;color:#0e6655">Testodak</p>
<h1 style="margin:0 0 12px;font-size:23px;line-height:1.3">${title}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#55617a">${text}</p>
${button ? `<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;background:#0e6655;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:10px">${button}</a></p>\n` : ""}<p style="margin:0;font-size:13px;line-height:1.6;color:#5f6a81">${foot}</p>
</td></tr></table></td></tr></table></body></html>
`;
const link = (type) => `{{ .SiteURL }}/auth/onay?token_hash={{ .TokenHash }}&amp;type=${type}`, S = "{{site}}", F = "Bu e-postayı Testodak hesabınızla ilgili olduğu için aldınız.";
const T = {
  "eposta-dogrulama": ["E-posta adresinizi doğrulayın", "Hesabınızı açmak için aşağıdaki düğmeye tıklayın.", "E-postamı doğrula", link("email"), "Bu hesabı siz açmadıysanız e-postayı dikkate almayın."],
  "sifre-sifirlama": ["Şifrenizi yenileyin", "Yeni şifre belirlemek için aşağıdaki düğmeye tıklayın. Bağlantı kısa süre geçerlidir.", "Yeni şifre belirle", link("recovery"), "Bu isteği siz yapmadıysanız şifreniz değişmez, e-postayı silebilirsiniz."],
  "eposta-degistirme": ["Yeni e-posta adresinizi onaylayın", "Hesabınızın e-posta adresini değiştirmek için onay verin.", "Değişikliği onayla", link("email_change"), "Bu isteği siz yapmadıysanız şifrenizi değiştirin."],
  "hos-geldin": ["Hoş geldiniz, {{ad}}", "Hesabınız hazır. Bir sınav PDF’i açın, soruları seçin, kâğıdınız hazır olsun.", "İlk sınavımı hazırla", `${S}/panel/soru-kirp`, F],
  "abonelik-basladi": ["{{plan}} planınız başladı", "Planınız {{bitis}} tarihine kadar geçerli. Aylık {{kredi}} kredi hesabınıza tanımlandı.", "Aboneliğimi gör", `${S}/panel/abonelik`, F],
  "odeme-basarili": ["Ödemeniz alındı", "{{tutar}} tutarındaki ödemeniz {{tarih}} tarihinde onaylandı.", "Ödeme geçmişim", `${S}/panel/abonelik`, F],
  "odeme-basarisiz": ["Ödemeniz tamamlanamadı", "{{tutar}} tutarındaki ödeme alınamadı. Kart bilgilerinizi kontrol edip yeniden deneyebilirsiniz.", "Yeniden dene", `${S}/panel/abonelik`, F],
  "kredi-yuklendi": ["Krediniz yüklendi", "Hesabınıza {{kredi}} kredi eklendi.", "Kredilerimi gör", `${S}/panel/kredi`, F],
  "sinav-sonucu": ["{{sinav}} sonucunuz hazır", "Öğretmeniniz sınav sonucunuzu paylaştı.", "Sonucu gör", "{{baglanti}}", "Bu e-postayı katıldığınız sınav nedeniyle aldınız."],
};
for (const [k, a] of Object.entries(T)) fs.writeFileSync(`supabase/templates/${k}.html`, page(...a)); console.log(Object.keys(T).length, "şablon yazıldı");
