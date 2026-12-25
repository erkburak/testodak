import { Baloo_2, Nunito } from "next/font/google";
const b = Baloo_2({ subsets: ["latin", "latin-ext"], weight: ["700"], variable: "--f-baloo", display: "swap" });
const n = Nunito({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--f-nunito", display: "swap" });
/** Önizleme, PDF'e gömülen yazı tiplerinin aynısını kullanır. */
export const ooYazi = `${b.variable} ${n.variable}`;
