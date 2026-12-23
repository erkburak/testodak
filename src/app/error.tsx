"use client";
import { Button, Empty } from "@/components/ui";
export default function Err({ reset }: { reset: () => void }) { return <main className="px-5 py-10"><Empty title="Bir şeyler ters gitti" action={<Button onClick={reset}>Yeniden dene</Button>}>Sayfa yüklenemedi. Birkaç saniye sonra tekrar deneyin.</Empty></main>; }
