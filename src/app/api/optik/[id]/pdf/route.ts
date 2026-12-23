import { api, limit, uuid } from "@/lib/api";
import { withUser } from "@/lib/db";
import { sheets } from "@/lib/optik/not";
import { renderForms } from "@/lib/optik/pdf";
import { formHead } from "@/lib/optik/sunucu";
export const GET = api(async (req, { user, params }) => {
  const id = uuid(params.id); await limit(`pdf:${user.id}`, 60, 60, "Çok sık PDF oluşturuyorsunuz. Birkaç saniye bekleyin."); const { f, school } = await withUser(user.id, async (tx) => ({ f: await formHead(tx, id), school: ((await tx`select institution_name from teacher_settings`)[0]?.institution_name ?? "") as string }));
  const pdf = await renderForms(sheets(f.layout, f.kod), { title: f.title, school, subject: f.subject ?? "" }); return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `${req.nextUrl.searchParams.get("indir") ? "attachment" : "inline"}; filename="optik-form.pdf"`, "cache-control": "no-store" } });
});
