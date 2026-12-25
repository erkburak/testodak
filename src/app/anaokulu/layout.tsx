import type { Metadata } from "next";
import { OoKabuk } from "@/components/okuloncesi/kabuk"; import { requireOo } from "@/lib/auth";
export const metadata: Metadata = { title: { default: "Okul Öncesi", template: "%s | Testodak Okul Öncesi" }, robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) { return <OoKabuk u={await requireOo()}>{children}</OoKabuk>; }
