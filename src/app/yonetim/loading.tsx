import { Skeleton } from "@/components/ui";
export default function Loading() { return <div aria-busy="true" aria-label="Yükleniyor"><Skeleton className="mb-3 h-9 w-64" /><Skeleton className="mb-8 h-5 w-96 max-w-full" /><div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div><Skeleton className="mt-6 h-64" /></div>; }
