import { Skeleton } from "@/components/ui";
export default function Loading() { return <div aria-busy="true" aria-label="Yükleniyor"><Skeleton className="mb-4 h-8 w-64" /><Skeleton className="h-[60dvh]" /></div>; }
