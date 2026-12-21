import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, LogIn } from "lucide-react";
import { Container } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { createServerSupabase } from "@/lib/supabase/server";
import { landingForRole } from "@/lib/supabase/sign-in";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Kembali dari SiKANDA",
  description: "Kembali ke portal sekolah dari aplikasi SiKANDA 45-3.",
  robots: { index: false, follow: false },
};

/**
 * Tujuan balik dari SiKANDA ke portal.
 * Sesi portal masih aktif → langsung ke dashboard peran.
 * Sesi habis → login ringkas dengan pesan singkat.
 */
export default async function Page() {
  const sb = await createServerSupabase();
  const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };

  if (user && sb) {
    const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
    if (profile && profile.active !== false) {
      redirect(landingForRole(String(profile.role ?? "")));
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-cream px-4 py-10">
      <Container className="max-w-md">
        <Card className="border bg-white p-7 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-royal/10 text-royal" aria-hidden>
            <LogIn className="h-6 w-6" />
          </span>
          <h1 className="mt-3 text-xl font-bold text-navy-deep">Kembali ke Portal</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Sesi portal Anda sudah berakhir atau belum masuk. Masuk sekali lagi untuk melanjutkan ke dashboard Anda.
          </p>
          <div className="mt-5 grid gap-2">
            <Link href="/login?next=%2Fsso%2Freturn" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-royal px-4 py-2.5 text-sm font-bold text-white hover:bg-royal/90">
              Masuk ke Portal <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/" className="text-sm font-semibold text-royal hover:underline">Kembali ke website sekolah</Link>
          </div>
        </Card>
      </Container>
    </main>
  );
}
