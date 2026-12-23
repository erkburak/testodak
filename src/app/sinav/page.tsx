import type { Metadata } from "next";
import { Brand } from "@/components/marka";
import { CodeForm } from "./kod-formu";
export const metadata: Metadata = { title: "Sınava katıl", description: "Öğretmeninizin verdiği kodla online sınava katılın. Hesap açmanız gerekmez.", alternates: { canonical: "/sinav" } };
export default function Page() { return <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-10"><Brand /><div className="my-auto py-10"><h1 className="text-3xl font-semibold">Sınava katıl</h1><p className="mt-2 text-soft">Hesap açmanız gerekmez.</p><CodeForm /></div></main>; }
