import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { KOSP, MISI_KOSP, TUJUAN_KOSP, PROGRAM_PENDUKUNG, PEMBIASAAN } from "@/lib/data/kosp";
import { getPublishedPrograms } from "@/lib/data/site-server";
import { FileText, CheckCircle2 } from "lucide-react";
export const metadata: Metadata = { title: `KOSP/KSP TP ${KOSP.academicYear}` };
export const revalidate = 60;

export default async function Page() {
  const { items: programItems, source: programSource } = await getPublishedPrograms();
  // Arsip akademik hanya dari database nyata (bukan data contoh).
  const archive = programSource === "supabase"
    ? programItems.reduce<Record<string, string[]>>((acc, p) => {
        const year = p.academicYear?.trim() || "Tahun pelajaran belum dicatat";
        acc[year] = [...(acc[year] ?? []), p.title];
        return acc;
      }, {})
    : {};
  const archiveYears = Object.keys(archive).sort((a, b) => b.localeCompare(a));
  return (
    <>
      <PageHero kicker="Akademik" title={`${KOSP.title}`} description={`Kurikulum Operasional Satuan Pendidikan SMP Empat Lima 3 Kedungpring TP ${KOSP.academicYear}.`} crumbs={[{ label: "Akademik", href: "/akademik" }, { label: "KOSP" }]} />
      <Container className="max-w-4xl py-8">
        <Card className="mb-6 border bg-cream p-5">
          <div className="flex flex-wrap items-center gap-3">
            <FileText className="h-5 w-5 text-royal" aria-hidden />
            <span className="text-sm"><strong>NPSN {KOSP.npsn}</strong> · NISP {KOSP.nisp} · TP {KOSP.academicYear} · {KOSP.sistemKurikulum} {KOSP.fase}</span>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="font-semibold text-navy-deep">Status dokumen</dt><dd className="mt-0.5"><span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">{KOSP.status}</span></dd></div>
            <div><dt className="font-semibold text-navy-deep">Tanggal pengesahan</dt><dd className="mt-0.5 text-muted-foreground">{KOSP.tanggalPengesahan}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Pengesahan</dt><dd className="mt-0.5 text-muted-foreground">{KOSP.pengesahInstansi}</dd></div>
          </dl>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Ringkasan umum: sekolah menyelenggarakan {KOSP.sistemKurikulum} {KOSP.fase} dengan {KOSP.hariMasuk.toLowerCase()}.
            Struktur kurikulum, mata pelajaran, dan alokasi waktu selengkapnya dipublikasikan untuk masyarakat pada halaman Kurikulum.
            Berkas KOSP/KSP lengkap tidak dipublikasikan pada halaman ini.
          </p>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <Card className="border bg-card p-5"><h3 className="font-bold text-navy-deep">Visi</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{KOSP.visiKosp}</p><p className="mt-3 text-sm text-muted-foreground"><strong className="text-navy-deep">Motto:</strong> “{KOSP.motto}”</p></Card>
          <Card className="border bg-card p-5"><h3 className="font-bold text-navy-deep">Dasar Umum</h3><ul className="mt-2 grid list-disc gap-1 pl-5 text-sm text-muted-foreground">{KOSP.landasan.map((item) => <li key={item}>{item}</li>)}</ul><p className="mt-3 text-sm text-muted-foreground"><strong className="text-navy-deep">Penutup:</strong> “{KOSP.mottoPenutup}.”</p></Card>
        </div>

        <h2 className="mb-4 mt-8 text-xl font-bold text-navy-deep">Misi</h2>
        <Card className="border bg-card p-5"><ol className="grid list-decimal gap-1.5 pl-5 text-sm text-muted-foreground">{MISI_KOSP.map((m) => <li key={m}>{m}</li>)}</ol></Card>

        <h2 className="mb-4 mt-8 text-xl font-bold text-navy-deep">Tujuan Pendidikan</h2>
        <div className="grid gap-3 sm:grid-cols-2">{TUJUAN_KOSP.map((t) => <Card key={t.label} className="border bg-card p-5"><h3 className="font-bold text-navy-deep">{t.label}</h3><p className="mt-1.5 text-sm text-muted-foreground">{t.text}</p></Card>)}</div>

        {/* Program pendukung */}
        <h2 className="mb-4 mt-8 text-xl font-bold text-navy-deep">Program Pendukung</h2>
        <div className="grid gap-3 sm:grid-cols-2">{PROGRAM_PENDUKUNG.map((p) => <Card key={p.nama} className="border bg-card p-5"><h3 className="font-bold text-navy-deep">{p.nama}</h3><p className="mt-1.5 text-sm text-muted-foreground">{p.pelaksanaan}</p></Card>)}</div>

        {/* Pembiasaan */}
        <h2 className="mb-4 mt-8 text-xl font-bold text-navy-deep">Pembiasaan Karakter & Ibadah Harian</h2>
        <Card className="border bg-card p-5"><ul className="grid gap-2 sm:grid-cols-2">{PEMBIASAAN.map((p) => <li key={p} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{p}</li>)}</ul></Card>

        {/* Arsip program akademik per tahun pelajaran (dari database, bila ada) */}
        {archiveYears.length > 0 && (
          <>
            <h2 className="mb-4 mt-8 text-xl font-bold text-navy-deep">Arsip Program per Tahun Pelajaran</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {archiveYears.map((year) => (
                <Card key={year} className="border bg-card p-5">
                  <h3 className="font-bold text-navy-deep">{year}</h3>
                  <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
                    {archive[year].map((t) => <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{t}</li>)}
                  </ul>
                </Card>
              ))}
            </div>
          </>
        )}

        <p className="mt-5 text-xs text-muted-foreground">Sumber: dokumen resmi KOSP/KSP TP {KOSP.academicYear}.</p>
      </Container>
    </>
  );
}
