import { Andika, Arimo, Caveat, Open_Sans, Patrick_Hand, Poppins, Tinos } from "next/font/google";
// Yalnızca kullanılan yazı tipi indirilir; dosyalar kendi sunucumuzdan gelir.
const arimo = Arimo({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], preload: false });
const tinos = Tinos({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], style: ["normal", "italic"], preload: false });
const acik = Open_Sans({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], preload: false });
const poppins = Poppins({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], style: ["normal", "italic"], preload: false });
const andika = Andika({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], style: ["normal", "italic"], preload: false });
const patrick = Patrick_Hand({ subsets: ["latin", "latin-ext"], weight: "400", preload: false });
const caveat = Caveat({ subsets: ["latin", "latin-ext"], preload: false });
export const FONTLAR = { arial: ["Arial tarzı", arimo], times: ["Times tarzı", tinos], opensans: ["Open Sans", acik], poppins: ["Poppins", poppins], andika: ["Andika (okul)", andika], patrick: ["El yazısı", patrick], caveat: ["El yazısı, ince", caveat] } as const;
export type FontAdi = keyof typeof FONTLAR;
export const aile = (f: FontAdi) => FONTLAR[f][1].style.fontFamily;
