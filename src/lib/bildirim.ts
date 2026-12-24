import "server-only";
import { withUser } from "./db";
export interface Bildirim { id: string; title: string; body: string; href: string | null; created_at: string; read: boolean }
export const sonBildirimler = async (uid: string): Promise<Bildirim[]> => (await withUser(uid, (tx) => tx`select id, title, body, href, created_at, read_at is not null as read from notifications order by created_at desc limit 8`)).map((n) => ({ ...n, created_at: n.created_at.toISOString() }) as Bildirim);
