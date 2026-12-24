import { api } from "@/lib/api";
import { sonBildirimler } from "@/lib/bildirim";
export const GET = api(async (_r, { user }) => sonBildirimler(user.id));
