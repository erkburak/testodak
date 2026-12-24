import { aiReady } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { Bank } from "./banka";
export const metadata = { title: "Soru Bankam" };
export default async function Page() { await requireUser(); return <Bank ai={await aiReady()} />; }
