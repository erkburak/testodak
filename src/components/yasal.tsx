import type { ReactNode } from "react";
/** Yasal metinlerde ve sayfa altında geçen işletme bilgileri tek yerdedir. */
export const ILETISIM = { unvan: "Burak ERK", adres: "İstanbul, Bayrampaşa", eposta: "testodakcom@gmail.com", guncel: "25 Aralık 2026" };
export const Eposta = () => <a href={`mailto:${ILETISIM.eposta}`} className="font-medium text-pine underline underline-offset-4">{ILETISIM.eposta}</a>;
export const Legal = ({ title, children }: { title: string; children: ReactNode }) => <article className="metin mx-auto max-w-3xl px-5 py-14 text-[17px] sm:px-8"><h1 className="text-4xl font-bold">{title}</h1><p className="!mt-3 !mb-8 text-[15px] text-soft">Son güncelleme: {ILETISIM.guncel}</p>{children}
  <h2>İletişim</h2><address className="not-italic"><p>{ILETISIM.unvan}<br />{ILETISIM.adres}<br /><Eposta /></p></address></article>;
