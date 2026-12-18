"use client";
import Link from "next/link";
import { useStudent } from "@/components/student/student-context";
import { StudentLoading, StudentEmpty, StudentError, SectionTitle } from "@/components/student/student-states";
import { Card } from "@/components/ui/card";
const KIND: Record<string,string> = { tugas:"Tugas", ulangan:"Ulangan", ujian:"Ujian" };
export default function Page() {
  const { data, loading, error, reload } = useStudent();
  if (loading) return <StudentLoading />; if (error) return <StudentError message={error} onRetry={reload} />;
  const grades = data?.grades ?? []; const rep = data?.report; const certs = data?.certificates ?? [];
  return (<div className="mx-auto max-w-5xl space-y-6">
    <SectionTitle title="Nilai Pribadi & Capaian Belajar" />
    <p className="text-sm text-muted-foreground">Rekap nilai tugas/ulangan & rapor khusus siswa sesi aktif. {data?.student.isSimulation ? " (Simulasi.)" : ""}</p>
    {/* Rekap */}
    <div className="grid gap-3 sm:grid-cols-3">
      <Card className="border bg-white p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Rerata sementara</p><p className="mt-1 text-2xl font-bold text-royal">{rep?.average || "—"}</p></Card>
      <Card className="border bg-white p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Catatan</p><p className="mt-1 text-sm">{rep?.note || "—"}</p></Card>
      <Card className="border bg-white p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Catatan wali kelas</p><p className="mt-1 text-sm">{rep?.homeroomNote || "—"}</p></Card>
    </div>
    {/* Rekap nilai */}
    <section><SectionTitle title="Rekap Nilai Tugas / Ulangan / Ujian" />
      {grades.length === 0 ? <StudentEmpty title="Belum ada nilai" description="Nilai akan tampil setelah dinilai guru." /> : (
        <Card className="overflow-x-auto border bg-white p-0"><table className="w-full min-w-[520px] text-sm"><thead className="bg-cream"><tr><th className="px-4 py-2 text-left">Mata Pelajaran</th><th className="px-4 py-2 text-left">Jenis</th><th className="px-4 py-2 text-left">Judul</th><th className="px-4 py-2 text-right">Nilai</th><th className="px-4 py-2 text-left">Tanggal</th></tr></thead><tbody>{grades.map((g) => <tr key={g.id} className="border-t"><td className="px-4 py-2">{g.subject}</td><td className="px-4 py-2">{KIND[g.kind]}</td><td className="px-4 py-2 font-semibold text-navy-deep">{g.title}</td><td className="px-4 py-2 text-right tabular-nums">{g.score}/{g.maxScore}</td><td className="px-4 py-2">{new Date(g.date).toLocaleDateString("id-ID")}</td></tr>)}</tbody></table></Card>
      )}
    </section>
    {/* Rapor */}
    <section><SectionTitle title="Rapor / Capaian Belajar" />
      <Card className="border bg-white p-5 text-sm text-muted-foreground">Ringkasan rapor per mata pelajaran & capaian belajar akan tampil dari sistem. <span className="text-navy-deep">Catatan wali kelas:</span> {rep?.homeroomNote || "—"}</Card>
    </section>
    <section><SectionTitle title="Prestasi & Sertifikat" action={<Link href="/siswa/sertifikat" className="text-sm font-semibold text-royal hover:underline">Lihat semua sertifikat</Link>} />
      {certs.length === 0 ? <StudentEmpty title="Belum ada sertifikat" description="Sertifikat dan prestasi dari SiKANDA 45-3 akan tampil di halaman Sertifikat." /> : (
        <Card className="overflow-x-auto border bg-white p-0"><table className="w-full min-w-[520px] text-sm"><thead className="bg-cream"><tr><th className="px-4 py-2 text-left">Nomor</th><th className="px-4 py-2 text-left">Prestasi</th><th className="px-4 py-2 text-left">Tanggal Terbit</th></tr></thead><tbody>{certs.slice(0, 3).map((c) => <tr key={c.id} className="border-t"><td className="px-4 py-2 tabular-nums">{c.number || "-"}</td><td className="px-4 py-2 font-semibold text-navy-deep">{c.achievement}</td><td className="px-4 py-2">{c.issuedOn ? new Date(c.issuedOn).toLocaleDateString("id-ID") : "-"}</td></tr>)}</tbody></table></Card>
      )}
    </section>
  </div>);
}
