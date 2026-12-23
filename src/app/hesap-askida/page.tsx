import { SignOut } from "@/components/cikis";
import { Brand } from "@/components/marka";
import { Empty } from "@/components/ui";
export const metadata = { title: "Hesap askıda", robots: { index: false } };
export default function Page() { return <main className="mx-auto max-w-xl px-5 py-10"><Brand /><Empty title="Hesabınız askıya alındı" action={<SignOut />}>Panele erişiminiz durduruldu. Verileriniz saklanıyor. Bir yanlışlık olduğunu düşünüyorsanız platform yöneticisiyle iletişime geçin.</Empty></main>; }
