import clsx from "clsx";
export type V = "ana" | "ikincil" | "sade" | "tehlike";
export const btn = (v: V = "ana", s: "s" | "m" | "l" = "m") => clsx("inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-colors whitespace-nowrap disabled:opacity-55 select-none",
  s === "s" ? "min-h-9 px-3 text-sm" : s === "l" ? "min-h-12 px-5 text-base" : "min-h-[42px] px-4 text-[15px]",
  v === "ana" ? "bg-pine text-white hover:bg-pine2" : v === "ikincil" ? "border border-line2 bg-white text-ink hover:border-ink/40 hover:bg-paper" : v === "tehlike" ? "border border-rose/40 bg-white text-rose hover:bg-blush" : "text-soft hover:bg-ink/5 hover:text-ink");
