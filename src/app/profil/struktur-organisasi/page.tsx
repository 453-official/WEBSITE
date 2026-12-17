import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { SITE } from "@/lib/site";
import { getSchoolProfile } from "@/lib/data/site-server";
import { getOrgPositions } from "@/lib/data/content-server";

export const metadata: Metadata = { title: "Struktur Organisasi" };
export const revalidate = 60;

const UNITS = ["Waka Kurikulum", "Waka Kesiswaan", "Waka Sarana dan Prasarana", "Tata Usaha", "Bidang Keagamaan", "Bidang Kokurikuler", "Bidang Olahraga", "UKS"];

export default async function Page() {
  const [{ profile }, fromDb] = await Promise.all([getSchoolProfile(), getOrgPositions()]);
  const units = fromDb.length ? fromDb : UNITS.map((unit) => ({ unit, officerName: "", periodLabel: "" }));
  const hasOfficers = units.some((u) => u.officerName);
  return (
    <>
      <PageHero kicker="Profil Sekolah" title="Struktur Organisasi" description="Susunan kepemimpinan dan unit kerja sekolah." crumbs={[{ label: "Profil", href: "/profil" }, { label: "Struktur Organisasi" }]} />
      <Container className="max-w-4xl py-8">
        <div className="flex flex-col items-center">
          <Card className="w-64 border-2 border-royal bg-royal p-4 text-center text-white">
            <p className="text-xs uppercase tracking-wider text-cyan-soft">Pimpinan</p>
            <p className="mt-1 font-bold">{profile.principalName || SITE.principal}</p>
            <p className="text-sm text-slate-200">Kepala Sekolah</p>
          </Card>
          <div className="h-8 w-0.5 bg-slate-300" aria-hidden />
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {units.map((u) => (
              <Card key={u.unit} className="border bg-card p-4 text-center text-sm font-semibold text-navy-deep">
                {u.unit}
                {u.officerName && <span className="mt-1 block text-[13px] font-medium text-muted-foreground">{u.officerName}</span>}
                {u.periodLabel && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{u.periodLabel}</span>}
              </Card>
            ))}
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          {hasOfficers ? "Nama pejabat dan periode kepengurusan sekolah." : "Nama pejabat belum dilampirkan."}
        </p>
      </Container>
    </>
  );
}
