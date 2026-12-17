import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, PlayCircle, Tag, User } from "lucide-react";
import { Container, PageHero } from "@/components/school/common";
import { Gallery } from "@/components/school/gallery";
import { ShareButtons } from "@/components/school/share-buttons";
import { getGalleryAlbumBySlug, getGalleryTaxonomy } from "@/lib/data/content-server";
import { galleryCategoryLabel } from "@/lib/site";
import { Button } from "@/components/ui/button";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ album: string }> }): Promise<Metadata> {
  const { album } = await params;
  const { album: a } = await getGalleryAlbumBySlug(album);
  return a ? { title: a.title, description: a.description } : { title: "Album tidak ditemukan" };
}

function youtubeEmbed(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export default async function Page({ params }: { params: Promise<{ album: string }> }) {
  const { album } = await params;
  const [{ album: a, photos }, taxonomy] = await Promise.all([getGalleryAlbumBySlug(album), getGalleryTaxonomy()]);
  if (!a) notFound();
  const embed = youtubeEmbed(a.videoUrl);
  const tags = (a.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  return (
    <>
      <PageHero kicker={galleryCategoryLabel(a, taxonomy)} title={a.title} description={a.description} crumbs={[{ label: "Galeri", href: "/galeri" }, { label: a.title }]} image={a.cover} />
      <Container className="py-12">
        <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {a.date && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-royal" aria-hidden /> {new Date(a.date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</span>}
          {a.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-royal" aria-hidden /> {a.location}</span>}
          {a.pic && <span className="inline-flex items-center gap-1.5"><User className="h-4 w-4 text-royal" aria-hidden /> Penanggung jawab: {a.pic}</span>}
          {a.academicYear && <span>Tahun pelajaran {a.academicYear}</span>}
        </div>
        {tags.length > 0 && (
          <p className="mb-6 flex flex-wrap items-center gap-2">
            <Tag className="h-4 w-4 text-royal" aria-hidden />
            {tags.map((t) => <span key={t} className="rounded-full bg-royal/10 px-3 py-1 text-xs font-semibold text-royal ring-1 ring-royal/15">{t}</span>)}
          </p>
        )}
        {embed && (
          <div className="mb-8 aspect-video w-full overflow-hidden rounded-2xl border bg-black shadow-lg">
            <iframe src={embed} title={`Video ${a.title}`} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
          </div>
        )}
        {a.videoUrl && !embed && (
          <div className="mb-8"><Button asChild variant="outline"><Link href={a.videoUrl} target="_blank" rel="noopener noreferrer"><PlayCircle className="h-4 w-4" aria-hidden /> Tonton video kegiatan</Link></Button></div>
        )}
        <Gallery photos={photos} taxonomy={taxonomy} />
        <div className="mt-10 border-t pt-6"><ShareButtons title={a.title} path={`/galeri/${a.slug}`} /></div>
      </Container>
    </>
  );
}
