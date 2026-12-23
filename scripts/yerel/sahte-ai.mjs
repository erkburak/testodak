// Yalnızca yerel testler içindir: gerçek bir model değildir, sabit yapılı yanıt döndürür.
export function answer(path, body) {
  const all = JSON.stringify(body);
  let out;
  if (all.includes("GOREV:DOGRULAMA")) { const n = (all.match(/#\d+/g) ?? []).length; out = { cevaplar: Array.from({ length: n }, (_, i) => ({ no: i + 1, cevap: i === 1 ? "B" : "A", sorunlu: false, not: "" })) }; }
  else if (all.includes("GOREV:METIN")) out = { metin: "Test metni: $\\frac{3}{8}$ ile $\\frac{1}{4}$ toplamı kaçtır?", tur: "coktan_secmeli", secenekler: ["$\\frac{5}{8}$", "$\\frac{4}{12}$", "$\\frac{1}{2}$", "$1$"], cevap: "A", tablo: [], guven: 0.9, uyari: "" };
  else { const n = +(all.match(/SORU_SAYISI:(\d+)/)?.[1] ?? 3); out = { sorular: Array.from({ length: n }, (_, i) => ({ tur: "coktan_secmeli", metin: `[SAHTE] ${i + 1}. deneme sorusu: $${i + 2}\\times ${i + 3}$ kaçtır?`, secenekler: [`${(i + 2) * (i + 3)}`, `${i + 40}`, `${i + 60}`, `${i + 80}`], cevap: "A", aciklama: "Çarpma işlemi yapılır.", zorluk: "orta", eslestirme: [], tablo: i === 0 ? [["Gün", "Satış"], ["Pazartesi", "12"], ["Salı", "18"]] : [], grafik: i === 1 ? { tur: "sutun", baslik: "Kitap sayısı", etiketler: ["Ocak", "Şubat", "Mart"], degerler: [12, 18, 9] } : { tur: "yok", baslik: "", etiketler: [], degerler: [] } })) }; }
  const text = JSON.stringify(out);
  if (path.includes("generateContent")) return { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 700 } };
  if (path.includes("models")) return { data: [{ id: "sahte-model" }], models: [{ name: "models/sahte-model" }] };
  return { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 900, output_tokens: 700 } };
}
