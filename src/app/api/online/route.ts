import { api, body } from "@/lib/api";
import { publish, publishSchema } from "@/lib/online";
export const maxDuration = 60;
export const POST = api(async (req, { user, token }) => publish(user, token, await body(req, publishSchema)));
