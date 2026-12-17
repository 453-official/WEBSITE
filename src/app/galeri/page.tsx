import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Container, PageHero, SectionHeading, SimulatedBadge } from "@/components/school/common";
import { Gallery } from "@/components/school/gallery";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getGalleryTaxonomy, getPublishedGallery } from "@/lib/data/content-server";
import { galleryCategoryLabel } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Galeri Kegiatan", description: "Galeri foto SMP Empat Lima 3 Kedungpring: kegiatan belajar, keagamaan, pramuka, ekstrakurikuler, dan prestasi." };

export default async function Page() {
  const [{ albums, photos, videos, source }, taxonomy] = await Promise.all([getPublishedGallery(), getGalleryTaxonomy()]);
  return (
    <>
      <PageHero kicker="Galeri Kegiatan" title="Galeri Kegiatan" description="Dokumentasi kegiatan sekolah yang dikelola melalui dashboard." crumbs={[{ label: "Galeri" }]} image="/images/gallery.svg" />
      <Container className="py-12">
        {source === "mock" ? (
          <div className="mb-5"><SimulatedBadge label="Foto contoh — galeri resmi sekolah" /></div>
        ) : photos.length === 0 ? (
          <div className="mb-5 rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada foto yang dipublikasikan.</div>
        ) : null}
        <Gallery photos={photos} taxonomy={taxonomy} />

        {albums.length > 0 && (
          <section className="mt-10" aria-label="Album Kegiatan">
            <SectionHeading kicker="Album" title="Album Kegiatan" className="mb-5" />
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              {albums.map((a) => (
                <Card key={a.id} className="group h-full overflow-hidden border bg-card p-0 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.99]">
                  <Link href={`/galeri/${a.slug}`} className="flex h-full flex-col">
                    <div className="relative aspect-[16/10] shrink-0 bg-muted"><Image src={a.cover || "/images/gallery.svg"} alt="" fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" /></div>
                    <div className="flex flex-1 flex-col p-3.5">
                      <p className="line-clamp-2 text-[15px] font-bold leading-snug text-navy-deep group-hover:text-royal">{a.title}</p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">{galleryCategoryLabel(a, taxonomy)}{a.academicYear ? ` · ${a.academicYear}` : ""}</p>
                      <span className="mt-auto pt-2.5 text-xs font-semibold text-royal">Lihat album →</span>
                    </div>
                  </Link>
                </Card>
              ))}
            </div>
          </section>
        )}

        {videos.length > 0 && (
          <section className="mt-10" aria-label="Galeri Video">
            <SectionHeading kicker="Video" title="Galeri Video" className="mb-5" />
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {videos.map((v) => (
                <Card key={v.id} className="h-full overflow-hidden border bg-card p-0 shadow-sm">
                  <div className="relative aspect-video bg-muted">
                    <Image src={v.thumbnail || "/images/gallery.svg"} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-navy-deep/85 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">Video</span>
                  </div>
                  <div className="p-3.5">
                    <p className="line-clamp-2 text-[15px] font-bold leading-snug text-navy-deep">{v.title}</p>
                    {v.description && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{v.description}</p>}
                    <p className="mt-2 truncate text-[11px] text-muted-foreground">{v.category}{v.academicYear ? ` · ${v.academicYear}` : ""}</p>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 text-center"><Button asChild variant="outline"><Link href="/media-sosial">Media Sosial Sekolah</Link></Button></div>
      </Container>
    </>
  );
}
