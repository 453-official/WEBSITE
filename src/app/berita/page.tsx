import type { Metadata } from "next";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { NewsBrowser } from "@/components/school/news-browser";
import { getPublishedNews } from "@/lib/data/news-server";
export const revalidate = 60;
export const metadata: Metadata = { title: "Berita & Artikel", description: "Portal berita SMP Empat Lima 3 Kedungpring: kategori, pencarian, dan pagination." };
export default async function Page() {
  const { articles, source } = await getPublishedNews();
  return (
    <>
      <PageHero kicker="Berita & Artikel" title="Berita & Artikel" description="Portal berita sekolah." crumbs={[{ label: "Berita" }]} image="/images/gallery.svg" />
      <Container className="py-12">
        {source === "mock" ? (
          <div className="mb-5"><SimulatedBadge label="Konten contoh — bukan berita resmi" /></div>
        ) : articles.length === 0 ? (
          <div className="mb-5 rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Belum ada berita yang diterbitkan. Berita resmi akan tampil di sini setelah dipublikasikan melalui dashboard.</div>
        ) : null}
        <NewsBrowser articles={articles} />
      </Container>
    </>
  );
}
