import { AppError } from "./errors";
export const MAX_BYTES = 25 * 1024 * 1024;
/** Uzantıya güvenmez; dosyanın ilk baytlarına bakar. */
export function sniff(b: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | "image/webp" | null {
  const s = Buffer.from(b.subarray(0, 1024)).toString("latin1");
  if (s.includes("%PDF-")) return "application/pdf";
  if (s.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (s.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}
export function checkFile(b: Uint8Array, max = MAX_BYTES) {
  if (!b.length) throw new AppError("Dosya boş görünüyor.");
  if (b.length > max) throw new AppError(`Dosya çok büyük. En fazla ${Math.round(max / 1048576)} MB yükleyebilirsiniz.`);
  const mime = sniff(b);
  if (!mime) throw new AppError("Desteklenmeyen dosya. PDF, JPG, PNG veya WEBP yükleyin.");
  if (mime === "application/pdf") {
    const s = Buffer.from(b).toString("latin1");
    // Çalıştırılabilir eylem ya da gömülü dosya taşıyan PDF'leri kabul etmiyoruz.
    if (/\/(Launch|EmbeddedFile)\b/.test(s)) throw new AppError("Bu PDF gömülü dosya ya da çalıştırma komutu içeriyor. Güvenlik nedeniyle işlenemiyor; dosyayı yeniden PDF olarak kaydedip deneyin.");
  }
  return mime;
}
