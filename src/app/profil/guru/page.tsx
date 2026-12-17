import type { Metadata } from "next";
import Image from "next/image";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GTY_ROSTER, GTY_COUNT } from "@/lib/data/gty";
import { getPublicTeachers } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Guru Tetap Yayasan (GTY)" };

export default async function Page() {
  const { items, source } = await getPublicTeachers();
  const teachers = items.length > 0 ? items : GTY_ROSTER;
  const showGtyNote = teachers.every((t) => /gty|guru tetap yayasan/i.test(t.role)) && teachers.length === GTY_COUNT;

  return (
    <>
      <PageHero
        kicker="Profil Sekolah"
        title="Guru & Tenaga Kependidikan"
        description={`Daftar guru dan tenaga kependidikan. Roster resmi Guru Tetap Yayasan (GTY): ${GTY_COUNT} orang.`}
        crumbs={[{ label: "Profil", href: "/profil" }, { label: "Guru & Tenaga Kependidikan" }]}
      />
      <Container className="py-8">
        {source === "mock" && <div className="mb-5"><SimulatedBadge label="Menampilkan roster GTY resmi (data contoh bila Supabase belum aktif)" /></div>}
        {showGtyNote && <p className="mb-5 text-sm text-muted-foreground">Jumlah Guru Tetap Yayasan (GTY): <strong>{teachers.length}</strong>.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {teachers.map((t) => (
            <Card key={t.id} className="border bg-card p-4 text-center">
              <div className="relative mx-auto aspect-square w-28 overflow-hidden rounded-2xl border bg-muted"><Image src={t.photo || "/images/profile.svg"} alt={t.name} fill sizes="112px" className="object-cover" /></div>
              <p className="mt-3 font-bold text-navy-deep">{t.name}</p>
              <Badge variant="outline" className="mt-1.5 border-royal/30 text-royal">{t.role || "Guru"}</Badge>
              {t.subject && <p className="mt-1 text-sm text-muted-foreground">{t.subject}</p>}
            </Card>
          ))}
        </div>
      </Container>
    </>
  );
}
