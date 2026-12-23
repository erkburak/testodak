import "server-only";
import Anthropic from "@anthropic-ai/sdk";
export type Kind = "gemini" | "openai" | "anthropic";
export type Part = { text: string } | { image: Buffer; mime: "image/jpeg" | "image/png" | "image/webp" };
export interface AiRequest { model: string; system: string; parts: Part[]; schema: Record<string, unknown>; name: string; effort: "low" | "medium" | "high"; maxTokens: number }
export interface AiReply { data: unknown; input: number; output: number }
export class AiError extends Error { constructor(message: string, public retryable = true, public input = 0, public output = 0) { super(message); } }
/** Yalnızca yerel test ortamında kullanılır; üretimde yok sayılır. */
const testUrl = () => (process.env.NODE_ENV !== "production" ? process.env.TESTODAK_AI_TEST_URL : undefined);
const TIMEOUT = 240_000;
function parse(text: string, i: number, o: number) { try { return JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim()); } catch { throw new AiError("Model geçerli bir yanıt döndürmedi.", true, i, o); } }
async function rest(url: string, headers: Record<string, string>, body?: unknown) {
  let r: Response;
  try { r = await fetch(url, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" }); }
  catch (e) { throw new AiError((e as Error).name === "TimeoutError" ? "Sağlayıcı zamanında yanıt vermedi." : "Sağlayıcıya bağlanılamadı."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AiError(`${r.status}: ${String(j?.error?.message ?? r.statusText).slice(0, 300)}`, r.status === 429 || r.status >= 500);
  return j;
}
async function anthropic(key: string, q: AiRequest): Promise<AiReply> {
  const client = new Anthropic({ apiKey: key, maxRetries: 2, timeout: TIMEOUT });
  try {
    const m = await client.beta.messages.stream({
      model: q.model, max_tokens: q.maxTokens, system: q.system,
      output_config: { effort: q.effort, format: { type: "json_schema", schema: q.schema } },
      // Güvenlik sınıflandırıcısı reddederse istek sunucu tarafında uygun yedek modele yönlenir.
      ...(/^claude-(opus|sonnet)-5-[56]$|^claude-opus-5$|^claude-fable-5-[12]$/.test(q.model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      messages: [{ role: "user", content: q.parts.map((p) => ("text" in p ? { type: "text" as const, text: p.text } : { type: "image" as const, source: { type: "base64" as const, media_type: p.mime, data: p.image.toString("base64") } })) }],
    }).finalMessage();
    const i = m.usage.input_tokens + (m.usage.cache_read_input_tokens ?? 0) + (m.usage.cache_creation_input_tokens ?? 0), o = m.usage.output_tokens, stop = m.stop_reason as string;
    if (stop === "refusal") throw new AiError("Model bu içeriği işlemeyi reddetti.", true, i, o);
    if (stop === "max_tokens") throw new AiError("Yanıt uzunluk sınırına takıldı.", true, i, o);
    if (stop === "schema_enforcement_failed") throw new AiError("Model beklenen biçimde yanıt veremedi.", true, i, o);
    return { data: parse(m.content.map((c) => (c.type === "text" ? c.text : "")).join(""), i, o), input: i, output: o };
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.APIError) throw new AiError(`${e.status ?? "bağlantı"}: ${e.message.slice(0, 300)}`, !e.status || e.status === 429 || e.status >= 500);
    throw new AiError("Sağlayıcıdan okunabilir yanıt alınamadı.");
  }
}
async function openai(key: string, q: AiRequest): Promise<AiReply> {
  const j = await rest(`${testUrl() ?? "https://api.openai.com"}/v1/responses`, { authorization: `Bearer ${key}` }, {
    model: q.model, instructions: q.system, max_output_tokens: q.maxTokens, store: false,
    input: [{ role: "user", content: q.parts.map((p) => ("text" in p ? { type: "input_text", text: p.text } : { type: "input_image", detail: "high", image_url: `data:${p.mime};base64,${p.image.toString("base64")}` })) }],
    text: { format: { type: "json_schema", name: q.name, schema: q.schema, strict: true } },
  });
  const i = j.usage?.input_tokens ?? 0, o = j.usage?.output_tokens ?? 0, c = (j.output ?? []).flatMap((x: { content?: { type: string; text?: string }[] }) => x.content ?? []);
  if (j.status === "incomplete") throw new AiError("Yanıt uzunluk sınırına takıldı.", true, i, o);
  if (c.some((x: { type: string }) => x.type === "refusal")) throw new AiError("Model bu içeriği işlemeyi reddetti.", true, i, o);
  return { data: parse(c.map((x: { text?: string }) => x.text ?? "").join(""), i, o), input: i, output: o };
}
async function gemini(key: string, q: AiRequest): Promise<AiReply> {
  const j = await rest(`${testUrl() ?? "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(q.model)}:generateContent`, { "x-goog-api-key": key }, {
    systemInstruction: { parts: [{ text: q.system }] }, contents: [{ role: "user", parts: q.parts.map((p) => ("text" in p ? p : { inlineData: { mimeType: p.mime, data: p.image.toString("base64") } })) }],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: q.schema, maxOutputTokens: q.maxTokens },
  });
  const i = j.usageMetadata?.promptTokenCount ?? 0, o = (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0), c = j.candidates?.[0];
  if (!c) throw new AiError("Model bu içeriği işlemeyi reddetti.", true, i, o);
  if (c.finishReason === "MAX_TOKENS") throw new AiError("Yanıt uzunluk sınırına takıldı.", true, i, o);
  return { data: parse((c.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join(""), i, o), input: i, output: o };
}
export const callProvider = (k: Kind, key: string, q: AiRequest) => (k === "anthropic" ? anthropic : k === "openai" ? openai : gemini)(key, q);
/** Anahtarı ücretsiz model listesi isteğiyle sınar. */
export async function listModels(k: Kind, key: string): Promise<string[]> {
  if (k === "anthropic") {
    try { const r: string[] = []; for await (const m of new Anthropic({ apiKey: key, timeout: 20_000, maxRetries: 1 }).models.list()) r.push(m.id); return r; }
    catch (e) { throw new AiError(e instanceof Anthropic.APIError ? `${e.status ?? "bağlantı"}: ${e.message.slice(0, 200)}` : "Bağlanılamadı."); }
  }
  if (k === "openai") return (await rest(`${testUrl() ?? "https://api.openai.com"}/v1/models`, { authorization: `Bearer ${key}` })).data.map((m: { id: string }) => m.id).sort();
  return (await rest(`${testUrl() ?? "https://generativelanguage.googleapis.com"}/v1beta/models?pageSize=200`, { "x-goog-api-key": key })).models.filter((m: { supportedGenerationMethods?: string[] }) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes("generateContent")).map((m: { name: string }) => m.name.replace("models/", ""));
}
