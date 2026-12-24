/** Dosyayı parça parça gönderir: Vercel, tek parça yanıtları 4,5 MB'ta keser; görsel soruların çok olduğu kâğıtlar bunu aşar. */
export function akis(b: Uint8Array, headers: Record<string, string>) {
  let i = 0; const N = 256 * 1024;
  return new Response(new ReadableStream<Uint8Array>({ pull(c) { if (i >= b.length) { c.close(); return; } c.enqueue(new Uint8Array(b.subarray(i, i + N))); i += N; } }), { headers });
}
