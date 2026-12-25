import "server-only";
import { sql } from "./db";
import { headCoz } from "./head-kodu";
export const headHam = async (): Promise<string> => { const [r] = await sql`select value from system_settings where key = 'head'`; return r?.value?.kod ?? ""; };
/** Kod okunamazsa sayfa kodsuz açılır. */
export const headKodu = async () => headCoz(await headHam().catch((e) => { console.error("Head kodu okunamadı", e); return ""; }));
