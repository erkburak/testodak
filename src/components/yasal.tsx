import type { ReactNode } from "react";
import { Note } from "./ui";
export const Legal = ({ title, children }: { title: string; children: ReactNode }) => <article className="metin mx-auto max-w-3xl px-5 py-14 text-[17px] sm:px-8"><h1 className="mb-6 text-4xl font-bold">{title}</h1><Note t="uyari">Bu metin taslaktır. Yayına alınmadan önce bir hukuk uzmanı tarafından incelenmeli, köşeli parantezli alanlar doldurulmalıdır.</Note>{children}</article>;
