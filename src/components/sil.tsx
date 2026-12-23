"use client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, msg } from "@/lib/istemci";
import { confirmBox, IconButton, toast } from "./ui";
export function DeleteButton({ url, title, text }: { url: string; title: string; text: string }) { const r = useRouter(), [b, setB] = useState(false); return <IconButton label={title} disabled={b} onClick={async () => { if (!(await confirmBox(title, text))) return; setB(true); try { await call(url, "DELETE"); toast("Silindi."); r.refresh(); } catch (e) { toast(msg(e), "kotu"); } finally { setB(false); } }}><Trash2 /></IconButton>; }
