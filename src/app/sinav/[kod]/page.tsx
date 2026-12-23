import type { Metadata } from "next";
import Link from "next/link";
import { btn } from "@/components/btn";
import { Brand } from "@/components/marka";
import { AppError } from "@/lib/errors";
import { studentState } from "@/lib/katil";
import { cleanCode, onlineByCode } from "@/lib/online";
import { ExamRoom } from "./sinav";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Online sınav", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ kod: string }> }) {
  const s = await onlineByCode(cleanCode((await params).kod)).then(studentState).catch((e) => { if (e instanceof AppError) return null; throw e; });
  if (!s) return <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-10"><Brand /><div className="my-auto"><h1 className="text-3xl font-semibold">Sınav bulunamadı</h1><p className="mt-2 mb-6 text-soft">Kodu yanlış yazmış olabilirsiniz ya da öğretmeniniz sınavı kaldırmış olabilir.</p><Link href="/sinav" className={btn()}>Kodu yeniden yaz</Link></div></main>;
  return <ExamRoom initial={s} />;
}
