import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { HesapDugme } from "./oturum";
/** Tek bir aramayı karşılayan tanıtım sayfalarının ortak parçaları. */
export const W = "mx-auto max-w-6xl px-5 sm:px-8", H = "text-3xl font-semibold sm:text-[40px]";
/** Alt sayfa kendi paylaşım bilgisini yazınca kök görsel düşer, bu yüzden açıkça verilir. */
export const PAYLASIM = [{ url: "/opengraph-image.png", width: 1200, height: 630 }];
export const sayfaBilgi = (yol: string, title: string, description: string): Metadata => ({ title, description, alternates: { canonical: yol }, openGraph: { type: "website", locale: "tr_TR", siteName: "Testodak", title: `${title} | Testodak`, description, url: yol, images: PAYLASIM } });
export const Li = ({ children }: { children: React.ReactNode }) => <li className="flex gap-3"><Check className="mt-1 size-[18px] shrink-0 text-pine" aria-hidden /><span>{children}</span></li>;
export function Kahraman({ baslik, alt, children }: { baslik: string; alt: string; children: React.ReactNode }) {
  return <section className={`${W} grid items-center gap-12 pt-12 pb-20 sm:pt-20 lg:grid-cols-[1.15fr_1fr]`}><div><h1 className="text-[40px] leading-[1.06] font-bold tracking-[-0.03em] sm:text-[58px]">{baslik}</h1><p className="mt-6 max-w-xl text-lg text-soft">{alt}</p><HesapDugme s="l" className="mt-7" ok={<ArrowRight className="size-5" />}>Ücretsiz başla</HesapDugme></div>{children}</section>;
}
export function Adimlar({ baslik, l }: { baslik: string; l: [string, string][] }) {
  return <section className="border-y border-line bg-white"><div className={`${W} py-20`}><h2 className={`${H} max-w-3xl`}>{baslik}</h2><ol className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">{l.map(([t, d], i) => <li key={t} className="border-t-2 border-pine pt-4"><h3 className="text-xl font-semibold">{i + 1}. {t}</h3><p className="mt-2 text-soft">{d}</p></li>)}</ol></div></section>;
}
/** Sık sorulanlar ve aynı içeriğin arama motorlarına verilen hâli. */
export function Sorular({ yol, ad, l }: { yol: string; ad: string; l: [string, string][] }) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", ld = { "@context": "https://schema.org", "@graph": [{ "@type": "BreadcrumbList", itemListElement: [["Testodak", site], [ad, site + yol]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) }, { "@type": "FAQPage", mainEntity: l.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] };
  return <section className={`${W} grid gap-8 py-20 lg:grid-cols-[1fr_1.7fr]`}><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /><h2 className={H}>Sık sorulanlar</h2><dl className="divide-y divide-line border-y border-line">{l.map(([q, a]) => <div key={q} className="py-5"><dt className="text-lg font-medium">{q}</dt><dd className="mt-2 text-soft">{a}</dd></div>)}</dl></section>;
}
export function Kapanis({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return <section className={`${W} pb-24`}><div className="cerceve flex flex-wrap items-center justify-between gap-6 p-8 sm:p-12" style={{ "--l": "34px" } as React.CSSProperties}><div className="max-w-xl"><h2 className="text-3xl font-semibold sm:text-4xl">{baslik}</h2><p className="mt-3 text-lg text-soft">{children}</p></div><HesapDugme s="l" ok={<ArrowRight className="size-5" />}>Ücretsiz başla</HesapDugme></div></section>;
}
