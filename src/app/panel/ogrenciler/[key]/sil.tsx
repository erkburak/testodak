"use client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, confirmBox, toast } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
export function DeleteStudent({ k, name, n }: { k: string; name: string; n: number }) { const r = useRouter(); return <Button v="tehlike" onClick={async () => { if (!(await confirmBox("Öğrencinin verilerini sil", `${name} için ${n} sınavın cevapları, puanları ve optik kâğıt görüntüleri kalıcı olarak silinir. Bu işlem geri alınamaz.`, "Kalıcı olarak sil"))) return; try { await call(`/api/ogrenciler/${k}`, "DELETE"); toast("Öğrencinin verileri silindi."); r.push("/panel/ogrenciler"); r.refresh(); } catch (e) { toast(msg(e), "kotu"); } }}><Trash2 className="size-4" />Verilerini sil</Button>; }
