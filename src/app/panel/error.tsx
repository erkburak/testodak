"use client";
import { Button, Empty } from "@/components/ui";
import { TriangleAlert } from "lucide-react";
export default function Err({ reset }: { reset: () => void }) { return <Empty icon={<TriangleAlert />} title="Bu sayfa yüklenemedi" action={<Button onClick={reset}>Yeniden dene</Button>}>Bağlantınızı kontrol edip tekrar deneyin. Kayıtlı çalışmalarınız etkilenmez.</Empty>; }
