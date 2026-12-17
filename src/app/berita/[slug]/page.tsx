import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, User } from "lucide-react";
import { getNewsBySlug, getPublishedNews } from "@/lib/data/news-server";
import { Container, Breadcrumbs } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { sanitizeHtml } from "@/lib/sanitize";
import { ShareButtons } from "@/components/school/share-buttons";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { article } = await getNewsBySlug(slug);
  if (!article) return { title: "Berita tidak ditemukan" };
  return { title: article.title, description: article.summary };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { article } = await getNewsBySlug(slug);
  if (!article) notFound();

  const { articles: all } = await getPublishedNews();
  const related = all.filter((n) => n.id !== article.id && (article.relatedIds.includes(n.id) || n.category === article.category)).slice(0, 3);
  const fallbackRelated = all.filter((n) => n.id !== article.id).slice(0, 3);
  const relatedFinal = related.length ? related : fallbackRelated;

  return (
    <Container className="max-w-4xl py-10">
      <Breadcrumbs items={[{ label: "Berita", href: "/berita" }, { label: article.category, href: "/berita" }, { label: article.title }]} className="mb-5" />
      <article>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge className="border-0 bg-royal text-white">{article.category}</Badge>
          {article.tags.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
        </div>
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-navy-deep sm:text-4xl">{article.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "-"}</span>
          <span className="inline-flex items-center gap-1.5"><User className="h-4 w-4" aria-hidden /> {article.author}</span>
        </div>
        <div className="mt-4 border-y py-3"><ShareButtons title={article.title} path={`/berita/${article.slug}`} /></div>

        <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-2xl border bg-muted">
          <Image src={article.thumbnail} alt={article.title} fill sizes="(max-width: 768px) 100vw, 768px" className="object-cover" priority />
        </div>

        <p className="mt-6 rounded-xl bg-cream p-4 text-lg font-medium leading-relaxed text-navy-deep">{article.summary}</p>

        <div className="prose prose-slate mt-6 max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(article.content) }} />

        {article.images.length > 0 && (
          <section className="mt-8" aria-label="Foto pendukung">
            <h2 className="mb-3 text-lg font-bold text-navy-deep">Foto Pendukung</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {article.images.map((img, i) => (
                <figure key={i} className="overflow-hidden rounded-xl border bg-muted">
                  <div className="relative aspect-[4/3]"><Image src={img.src} alt={img.alt ?? img.caption ?? ""} fill sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" /></div>
                  {img.caption && <figcaption className="px-3 py-2 text-xs text-muted-foreground">{img.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}
      </article>

      {relatedFinal.length > 0 && (
        <section className="mt-12" aria-label="Berita terkait">
          <h2 className="mb-4 text-lg font-bold text-navy-deep">Berita Terkait</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {relatedFinal.map((n) => (
              <Card key={n.id} className="group overflow-hidden border bg-card p-0 transition-all hover:shadow-lg">
                <Link href={`/berita/${n.slug}`} className="block">
                  <div className="relative aspect-[16/10] bg-muted"><Image src={n.thumbnail} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" /></div>
                  <div className="p-4"><p className="text-xs text-muted-foreground">{n.category}</p><p className="mt-1 font-semibold leading-snug text-navy-deep group-hover:text-royal">{n.title}</p></div>
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 border-t pt-6">
        <Link href="/berita" className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden /> Kembali ke Berita</Link>
      </div>
    </Container>
  );
}
