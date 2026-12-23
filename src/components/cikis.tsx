"use client";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button } from "./ui";
export const SignOut = () => <Button v="ikincil" onClick={async () => { await supabaseBrowser().auth.signOut(); location.href = "/"; }}>Çıkış yap</Button>;
