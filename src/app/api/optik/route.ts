import { api, body } from "@/lib/api";
import { createForm, formSchema } from "@/lib/optik/sunucu";
export const POST = api(async (req, { user }) => createForm(user, await body(req, formSchema)));
