import type { Metadata } from "next";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { getCalendarEvents } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Kegiatan Akademik" };

const fmt = (d: string) =>
  d && !Number.isNaN(Date.parse(d))
    ? new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : d;

export default async function Page() {
  const { items, source } = await getCalendarEvents();
  const events = items.filter((e) => e.category.trim().toLowerCase() === "akademik");
  return (
    <>
      <PageHero kicker="Akademik" title="Kegiatan Akademik" description="Agenda akademik sekolah dari kalender kegiatan resmi." crumbs={[{ label: "Akademik", href: "/akademik" }, { label: "Kegiatan Akademik" }]} />
      <Container className="max-w-3xl py-8">
        {source === "mock" && (
          <div className="mb-5"><SimulatedBadge label="Konten contoh — jadwal resmi sekolah" /></div>
        )}
        {events.length === 0 ? (
          <Card className="border bg-card p-6 text-sm text-muted-foreground">
            Belum ada kegiatan akademik yang terjadwal. Agenda berkategori Akademik dari kalender sekolah akan tampil di sini.
          </Card>
        ) : (
          <ul className="grid gap-3">
            {events.map((e) => (
              <li key={e.id}>
                <Card className="border bg-card p-4">
                  <p className="font-semibold text-navy-deep">{e.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {fmt(e.date)}{e.endDate && e.endDate !== e.date ? ` – ${fmt(e.endDate)}` : ""}
                  </p>
                  {e.description && <p className="mt-1.5 text-sm text-muted-foreground">{e.description}</p>}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
