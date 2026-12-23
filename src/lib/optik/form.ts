/** Optik formun geometrisi. PDF çizimi, okuyucu ve düzeltme ekranı aynı ölçüleri kullanır; birim milimetredir. */
export interface RowSpec { k: "harf" | "dy" | "yok"; n: number }
export interface FormSpec { kod: number; digits: number; booklets: string[]; rows: RowSpec[] }
export interface Bubble { x: number; y: number; label: string }
export interface Group { id: string; kind: "no" | "kitapcik" | "soru"; i: number; bubbles: Bubble[] }
export interface FormLayout { groups: Group[]; /** Kâğıt kıvrımına karşı birlikte hizalanan kabarcık öbekleri */ blocks: number[][]; cols: { x: number; rows: number }[]; answersY: number; gridX: number; gridY: number; bookletX: number }
export const PAGE = { w: 210, h: 297 }, FID = 7, R = 2.2, PITCH = 6, MAX_Q = 100, PER_COL = 25;
export const CORNERS: [number, number][] = [[13.5, 13.5], [196.5, 13.5], [196.5, 283.5], [13.5, 283.5]];
export const BITS = 40, CELL = 3, CODE_X = 45, CODE_Y = 13.5, CODE_H = 4;
const crc16 = (v: number) => { let c = 0xffff; for (const b of [(v >> 16) & 255, (v >> 8) & 255, v & 255]) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; };
export const encodeCode = (kod: number): boolean[] => { const c = crc16(kod); return Array.from({ length: BITS }, (_, i) => (i < 24 ? ((kod >> (23 - i)) & 1) === 1 : ((c >> (39 - i)) & 1) === 1)); };
export function decodeCode(b: boolean[]): number | null { let v = 0, c = 0; for (let i = 0; i < 24; i++) v = v * 2 + +b[i]; for (let i = 24; i < 40; i++) c = c * 2 + +b[i]; return v > 0 && crc16(v) === c ? v : null; }
export const codeText = (k: number) => k.toString(36).toUpperCase().padStart(5, "0");
export const rowLabels = (r: RowSpec) => (r.k === "dy" ? ["D", "Y"] : r.k === "harf" ? ["A", "B", "C", "D", "E"].slice(0, r.n) : []);
export function formLayout(f: FormSpec): FormLayout {
  const groups: Group[] = [], blocks: number[][] = [], gridX = 17, gridY = 59, bookletX = gridX + f.digits * PITCH + 8, answersY = 131;
  for (let d = 0; d < f.digits; d++) groups.push({ id: `no${d}`, kind: "no", i: d, bubbles: Array.from({ length: 10 }, (_, n) => ({ x: gridX + d * PITCH, y: gridY + n * PITCH, label: String(n) })) });
  for (let d = 0; d < f.digits; d += 4) blocks.push(Array.from({ length: Math.min(4, f.digits - d) }, (_, i) => d + i));
  if (f.booklets.length) { blocks.push([groups.length]); groups.push({ id: "kitapcik", kind: "kitapcik", i: 0, bubbles: f.booklets.map((label, n) => ({ x: bookletX, y: gridY + n * PITCH, label })) }); }
  const nc = Math.ceil(f.rows.length / PER_COL), cw = 183 / 4, cols: FormLayout["cols"] = [];
  for (let c = 0; c < nc; c++) {
    const x = 15 + c * cw, rows = Math.min(PER_COL, f.rows.length - c * PER_COL); cols.push({ x, rows }); let cur: number[] = [];
    for (let r = 0; r < rows; r++) { const i = c * PER_COL + r, l = rowLabels(f.rows[i]); if (r % 5 === 0 && cur.length) { blocks.push(cur); cur = []; } if (!l.length) continue; cur.push(groups.length); groups.push({ id: `s${i}`, kind: "soru", i, bubbles: l.map((label, k) => ({ x: x + 11 + k * PITCH, y: answersY + r * PITCH, label })) }); }
    if (cur.length) blocks.push(cur);
  }
  return { groups, blocks, cols, answersY, gridX, gridY, bookletX };
}
