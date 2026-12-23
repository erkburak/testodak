import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { loadForm } from "@/lib/optik/sunucu";
import { FormView } from "./optik";
export const metadata = { title: "Optik form" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const f = await withUser(u.id, (tx) => loadForm(tx, id)).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; }); return <FormView initial={JSON.parse(JSON.stringify(f))} open={!!u.limits.optik} />;
}
