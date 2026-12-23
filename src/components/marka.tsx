import Link from "next/link";
/** Kırpma köşeleri içinde işaretli optik balon: ürünün iki temel işi. */
export const Mark = ({ className = "size-8" }: { className?: string }) => <svg viewBox="0 0 32 32" className={className} aria-hidden><path d="M3 10V5a2 2 0 0 1 2-2h5M22 3h5a2 2 0 0 1 2 2v5M29 22v5a2 2 0 0 1-2 2h-5M10 29H5a2 2 0 0 1-2-2v-5" fill="none" stroke="#cf3f59" strokeWidth="2.6" strokeLinecap="round" /><circle cx="16" cy="16" r="7.6" fill="#0e6655" /><path d="m12.6 16.2 2.4 2.4 4.5-5" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const Brand = ({ href = "/" }: { href?: string }) => <Link href={href} className="inline-flex items-center gap-2.5 font-head text-xl font-bold tracking-tight text-ink"><Mark />Testodak</Link>;
