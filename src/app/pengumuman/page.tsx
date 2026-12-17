import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { AnnouncementBrowser } from "@/components/school/announcement-browser";
import { getPublishedAnnouncements } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Pengumuman", description: "Pengumuman resmi SMP Empat Lima 3 Kedungpring: umum, ujian, jadwal, PPDB, libur, dan informasi penting." };

export default async function Page() {
  const { items, source } = await getPublishedAnnouncements();
  return (
    <>
      <PageHero kicker="Papan Informasi Digital" title="Pengumuman" description="Pengumuman umum, ujian, jadwal kegiatan, PPDB, libur, dan informasi penting." crumbs={[{ label: "Pengumuman" }]} image="/images/announcement.svg" />
      <Container className="py-12">
        <AnnouncementBrowser announcements={items} source={source} />
      </Container>
    </>
  );
}
