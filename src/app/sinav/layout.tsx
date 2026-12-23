import "katex/dist/katex.min.css";
import { Overlays } from "@/components/ui";
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}<Overlays /></>; }
