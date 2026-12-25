import clsx from "clsx";
import { ciz, cizimAd, ogeSvg, sayfaSvg, type CizimStil, type Sayfa } from "@/lib/okuloncesi/sahne";
export const YAZI = { baslik: "var(--f-baloo)", metin: "var(--f-nunito)", kalin: "var(--f-nunito)" };
export const Cizim = ({ ad, s = "renk", className = "size-10", etiket }: { ad: string; s?: CizimStil; className?: string; etiket?: boolean }) => <svg viewBox="0 0 32 32" className={clsx("oo-cizim shrink-0", className)} role={etiket ? "img" : undefined} aria-label={etiket ? cizimAd[ad]?.[0] : undefined} aria-hidden={etiket ? undefined : true} dangerouslySetInnerHTML={{ __html: ogeSvg({ ...ciz(ad, 0, 0, 32, { s }), id: "c" }) }} />;
/** Sayfanın gerçek oranlı önizlemesi; PDF ile aynı SVG'den çizilir. */
export const SayfaGor = ({ s, className }: { s: Sayfa; className?: string }) => <div className={clsx("oo-sayfa overflow-hidden bg-white", className)} dangerouslySetInnerHTML={{ __html: sayfaSvg(s, YAZI) }} />;
