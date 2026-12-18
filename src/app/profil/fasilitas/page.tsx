import type { Metadata } from "next";
import Image from "next/image";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { getPublishedFacilities } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Fasilitas Sekolah" };

export default async function Page() {
  const { items, source } = await getPublishedFacilities();
  return (
    <>
      <PageHero kicker="Profil Sekolah" title="Fasilitas Sekolah" description="Sarana dan prasarana pembelajaran." crumbs={[{ label: "Profil", href: "/profil" }, { label: "Fasilitas Sekolah" }]} />
      <Container className="py-8">
        {source === "mock" && (
          <div className="mb-5"><SimulatedBadge label="Konten contoh — data fasilitas resmi sekolah" /></div>
        )}
        {items.length === 0 ? (
          <Card className="border bg-card p-6 text-sm text-muted-foreground">
            Belum ada data fasilitas yang diterbitkan. Sarana dan prasarana sekolah akan tampil di sini setelah pengelola memperbaruinya lewat dashboard admin.
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((f) => (
              <Card key={f.id} className="overflow-hidden border bg-card p-0">
                <div className="relative aspect-[4/3] bg-muted"><Image src={f.photo || "/images/school-building.svg"} alt={f.name} fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover" /></div>
                <div className="p-4">
                  <p className="font-bold text-navy-deep">{f.name}</p>
                  {(f.category || f.capacity) && (
                    <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-royal">
                      {f.category}{f.capacity ? ` · Kapasitas ${f.capacity}` : ""}
                    </p>
                  )}
                  {f.description && <p className="mt-1 text-sm text-muted-foreground">{f.description}</p>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
