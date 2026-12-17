import type { Metadata } from "next";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { CalendarView } from "@/components/school/calendar-view";
import { getCalendarEvents } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Kalender Akademik" };

export default async function Page() {
  const { items, source } = await getCalendarEvents();
  return (
    <>
      <PageHero kicker="Akademik" title="Kalender Akademik" description="Jadwal kegiatan tahun ajaran SMP Empat Lima 3 Kedungpring." crumbs={[{ label: "Akademik", href: "/akademik" }, { label: "Kalender Akademik" }]} />
      <Container className="py-8">
        {source === "mock" ? (
          <div className="mb-5"><SimulatedBadge label="Konten contoh — jadwal resmi sekolah" /></div>
        ) : items.length === 0 ? (
          <div className="mb-5 rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada agenda terjadwal.</div>
        ) : null}
        <CalendarView events={items} />
      </Container>
    </>
  );
}
