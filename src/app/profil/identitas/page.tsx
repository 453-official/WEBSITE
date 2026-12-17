import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { getSchoolProfile } from "@/lib/data/site-server";
import { SITE } from "@/lib/site";
import { KOSP } from "@/lib/data/kosp";

export const revalidate = 60;
export const metadata: Metadata = { title: "Identitas Sekolah" };

export default async function Page() {
  const { profile, source } = await getSchoolProfile();
  const IDENTITAS: [string, string][] = [
    ["Nama Sekolah", profile.name || SITE.name],
    ["Jenjang", "Sekolah Menengah Pertama (SMP)"],
    ["Nama Yayasan", profile.foundation || SITE.foundation],
    ["Kepala Sekolah", profile.principalName || SITE.principal],
    ["NPSN", profile.npsn || KOSP.npsn],
    ["NISP", profile.nisp || KOSP.nisp],
    ["Akreditasi", profile.accreditation || "Belum tersedia"],
    ["Kurikulum", profile.kurikulum ? `${profile.kurikulum} (Fase D)` : "Kurikulum Merdeka (Fase D)"],
    ["Sistem Kelas", "Kelas VII–IX · Fase D"],
    ["Alamat", profile.address],
    ["Desa/Kelurahan", profile.kelurahan],
    ["Kecamatan", profile.kecamatan],
    ["Kabupaten", profile.kota],
    ["Kode Pos", profile.postalCode],
    ["Provinsi", profile.provinsi],
    ["Negara", "Indonesia"],
  ];
  return (
    <>
      <PageHero kicker="Profil Sekolah" title="Identitas Sekolah" crumbs={[{ label: "Profil", href: "/profil" }, { label: "Identitas Sekolah" }]} />
      <Container className="max-w-3xl py-8">
        <Card className="overflow-hidden border bg-card p-0">
          <table className="w-full text-sm">
            <tbody>{IDENTITAS.map(([label, value]) => <tr key={label} className="border-b last:border-0"><th scope="row" className="w-1/3 bg-cream px-4 py-3 text-left font-semibold text-navy-deep">{label}</th><td className="px-4 py-3">{value}</td></tr>)}</tbody>
          </table>
        </Card>
        <p className="mt-3 text-xs text-muted-foreground">
          {source === "supabase"
            ? "Data identitas berikut bersumber dari data resmi sekolah."
            : `NPSN ${KOSP.npsn} & NISP ${KOSP.nisp} sesuai dokumen KOSP TP ${KOSP.academicYear}. Lokasi: Jl. Raya Waduk Gondang, Ds. Majenang, Kec. Kedungpring, Kab. Lamongan, Jawa Timur, Kode Pos 62272..`}
        </p>
      </Container>
    </>
  );
}
