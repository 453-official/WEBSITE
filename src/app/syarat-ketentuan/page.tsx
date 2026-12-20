import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan",
  description: "Syarat dan ketentuan penggunaan Portal SMP Empat Lima 3 Kedungpring: akun, data pendaftaran, konten sekolah, dan aplikasi terhubung.",
};

const SYARAT = [
  "Portal ini disediakan untuk SMP Empat Lima 3 Kedungpring.",
  "Gunakan akun milik sendiri; jangan membagikan kata sandi.",
  "Data yang didaftarkan (termasuk PPDB) harus benar.",
  "Konten berita, foto, dan dokumen milik sekolah; jangan dipakai untuk menyesatkan.",
  "Aplikasi terhubung (SiKANDA) memiliki ketentuan sendiri.",
  "Penyalahgunaan dapat menyebabkan akses dicabut.",
  "Layanan disediakan sebagaimana adanya dan dapat berubah sewaktu-waktu.",
  "Tunduk pada hukum Indonesia.",
];

export default function Page() {
  return (
    <>
      <PageHero kicker="Legal" title="Syarat & Ketentuan" description="Aturan penggunaan portal dan layanan sekolah daring." crumbs={[{ label: "Beranda", href: "/" }, { label: "Syarat & Ketentuan" }]} />
      <Container className="max-w-3xl py-8">
        <Card className="border bg-card p-6">
          <h2 className="text-lg font-bold text-navy-deep">Syarat &amp; Ketentuan Portal SMP Empat Lima 3 Kedungpring</h2>
          <p className="mt-2 text-sm text-muted-foreground">Dengan menggunakan portal ini, Anda menyetujui ketentuan berikut.</p>
          <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm">
            {SYARAT.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </Card>
      </Container>
    </>
  );
}
