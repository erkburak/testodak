import { AppError, api, uuid } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { withUser } from "@/lib/db";
import { removeFiles } from "@/lib/storage";
export const DELETE = api(async (_r, { user, params, token }) => {
  const id = uuid(params.id);
  const x = await withUser(user.id, async (tx) => {
    const [d] = await tx`select path from uploaded_documents where id = ${id}`; if (!d) throw new AppError("Belge bulunamadı.", 404);
    const pages = await tx`select path from document_pages where document_id = ${id}`, q = await tx`select image_path, shared_path from extracted_questions where document_id = ${id}`;
    await tx`delete from uploaded_documents where id = ${id}`; return { files: [d.path, ...pages.map((p) => p.path)] as string[], crops: q.flatMap((r) => [r.image_path, r.shared_path]) as string[] };
  });
  await removeFiles(token, x.files); await dropImages(token, user.id, x.crops);
});
