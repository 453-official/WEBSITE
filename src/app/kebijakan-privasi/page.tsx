import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Kebijakan privasi Portal SMP Empat Lima 3 Kedungpring: data yang diproses, penggunaannya, penyimpanan, berbagi, dan hak pengguna.",
};

const POIN: [string, string][] = [
  ["Data yang diproses", "Data yang Anda kirim (formulir kontak, pendaftaran PPDB seperti nama, kontak, dan dokumen), data akun portal (nama, email, peran), serta data akademik/kehadiran yang ditampilkan kepada pemilik akun."],
  ["Penggunaan", "Informasi sekolah, PPDB, portal siswa/guru, dan SSO ke aplikasi sekolah (SiKANDA)."],
  ["Penyimpanan", "Basis data sekolah (Supabase) dengan akses berbasis peran dan koneksi HTTPS."],
  ["Berbagi", "Data tidak dijual ke pihak ketiga; aplikasi sekolah terhubung hanya melalui SSO atas persetujuan Anda."],
  ["Data peserta didik", "Hanya ditampilkan kepada siswa/keluarga yang berhak dan staf berwenang."],
  ["Hak Anda", "Minta koreksi atau penghapusan data melalui kontak sekolah."],
  ["Kontak", "smpempatlima3mj.kdp@gmail.com"],
];

export default function Page() {
  return (
    <>
      <PageHero kicker="Legal" title="Kebijakan Privasi" description="Bagaimana portal sekolah memproses dan melindungi data Anda." crumbs={[{ label: "Beranda", href: "/" }, { label: "Kebijakan Privasi" }]} />
      <Container className="max-w-3xl py-8">
        <Card className="border bg-card p-6">
          <h2 className="text-lg font-bold text-navy-deep">Kebijakan Privasi Portal SMP Empat Lima 3 Kedungpring</h2>
          <p className="mt-2 text-sm text-muted-foreground">Portal ini dikelola untuk layanan informasi sekolah.</p>
          <ul className="mt-4 grid gap-3 text-sm">
            {POIN.map(([label, isi]) => (
              <li key={label} className="flex gap-2">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-royal" />
                <span><strong className="text-navy-deep">{label}:</strong>{" "}
                  {label === "Kontak" ? <a href={`mailto:${isi}`} className="text-royal hover:underline">{isi}</a> : isi}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </Container>
    </>
  );
}
