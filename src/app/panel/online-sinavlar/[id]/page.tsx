import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { monitor } from "@/lib/online-izle";
import { Watch } from "./izle";
export const metadata = { title: "Online sınav" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const m = await withUser(u.id, (tx) => monitor(tx, id)).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  return <Watch gelismis={u.limits.gelismis} kapasite={u.limits.online_katilimci} initial={m} site={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"} />;
}
