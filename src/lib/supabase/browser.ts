import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
export const supabaseBrowser = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
/** Şifre sıfırlama isteği için: bağlantı, isteği yapan tarayıcıya bağlı kalmaz; e-posta telefonda açılsa da çalışır. */
export const supabaseSifre = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "sifre-sifirlama" } });
