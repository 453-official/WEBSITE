import type { Metadata } from "next";
import { Container, PageHero, SectionHeading } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { SITE } from "@/lib/site";
import { getSchoolProfile } from "@/lib/data/site-server";
import { KOSP } from "@/lib/data/kosp";
export const metadata: Metadata = { title: "Visi dan Misi" };
export const revalidate = 60;

export default async function Page() {
  const { profile } = await getSchoolProfile();
  const visi = (profile.visi || SITE.visi).trim();
  const misi = profile.misi.length ? profile.misi : SITE.misi;
  return (
    <>
      <PageHero kicker="Profil Sekolah" title="Visi dan Misi" crumbs={[{ label: "Profil", href: "/profil" }, { label: "Visi dan Misi" }]} />
      <Container className="max-w-3xl py-8">
        <Card className="border-l-4 border-l-royal bg-card p-6">
          <SectionHeading kicker="Visi" title="Visi Sekolah" className="mb-3" />
          <p className="text-lg font-medium leading-relaxed text-navy-deep">“{visi}”</p>
        </Card>

        <Card className="mt-6 border bg-card p-6">
          <SectionHeading kicker="Misi" title="Misi Sekolah" className="mb-4" />
          <ol className="grid list-none gap-3">
            {misi.map((m, i) => (
              <li key={m} className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-royal text-xs font-bold text-white">{i + 1}</span><span className="leading-relaxed text-muted-foreground">{m}</span></li>
            ))}
          </ol>
        </Card>

        <Card className="mt-6 border bg-cream p-6">
          <SectionHeading kicker="Sumber Resmi" title={`${KOSP.title} TP ${KOSP.academicYear}`} className="mb-3" />
          <p className="text-sm text-muted-foreground">Dokumen KOSP/KSP resmi TP {KOSP.academicYear} menjadi rujukan pendukung visi dan misi sekolah di atas. Sekolah menampilkan satu versi visi resmi agar tidak menimbulkan kerancuan.</p>
          <p className="mt-2 text-sm font-semibold text-royal">{KOSP.motto}</p>
          
        </Card>
        <p className="mt-3 text-xs text-muted-foreground">Visi dan misi di atas adalah versi resmi yang ditampilkan sekolah.</p>
      </Container>
    </>
  );
}
