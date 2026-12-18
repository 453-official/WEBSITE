"use client";
import { CheckCircle2, Thermometer, CalendarCheck, Ban } from "lucide-react";
import { useStudent } from "@/components/student/student-context";
import { Card } from "@/components/ui/card";
import { StudentLoading, StudentEmpty, StudentError, StatCard, SectionTitle } from "@/components/student/student-states";
export default function Page() {
  const { data, loading, error, reload } = useStudent();
  if (loading) return <StudentLoading />; if (error) return <StudentError message={error} onRetry={reload} />;
  const a = data?.attendance; const total = a ? a.hadir + a.sakit + a.izin + a.alpa : 0; const acts = data?.activities ?? [];
  const pct = total ? Math.round(((a!.hadir) / total) * 100) : 0;
  return (<div className="mx-auto max-w-5xl space-y-4">
    <SectionTitle title="Rekap Kehadiran Pribadi" />
    <p className="text-sm text-muted-foreground">Kehadiran khusus siswa sesi aktif. {data?.student.isSimulation ? " (Simulasi.)" : ""}</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="Hadir" value={a?.hadir ?? 0} accent="emerald-600" />
      <StatCard label="Sakit" value={a?.sakit ?? 0} accent="amber-600" />
      <StatCard label="Izin" value={a?.izin ?? 0} accent="sky-600" />
      <StatCard label="Alpa" value={a?.alpa ?? 0} accent="red-600" />
    </div>
    {total === 0 ? <StudentEmpty title="Belum ada data kehadiran" description="Rekap kehadiran akan tampil setelah dicatat sistem." /> : (
      <div className="rounded-2xl border bg-white p-4"><p className="text-sm">Persentase kehadiran: <strong className="text-royal">{pct}%</strong> ({total} hari)</p>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div></div>
    )}
    <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-4">
      <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Hadir</span>
      <span className="flex items-center gap-1.5"><Thermometer className="h-3.5 w-3.5 text-amber-600" /> Sakit</span>
      <span className="flex items-center gap-1.5"><CalendarCheck className="h-3.5 w-3.5 text-sky-600" /> Izin</span>
      <span className="flex items-center gap-1.5"><Ban className="h-3.5 w-3.5 text-red-600" /> Alpa</span>
    </div>
    <section>
      <SectionTitle title="Kegiatan Terakhir" />
      {acts.length === 0 ? <StudentEmpty title="Belum ada kegiatan" description="Keikutsertaan kegiatan dari SiKANDA 45-3 akan tampil di sini." /> : (
        <Card className="border bg-white p-0"><ul className="divide-y divide-slate-100">{acts.map((act) => (
          <li key={act.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium text-navy-deep">{act.activityName}</span>
              <span className="block text-xs text-muted-foreground">{act.kind} · {new Date(act.date).toLocaleDateString("id-ID")}</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-royal">{act.status}</span>
          </li>
        ))}</ul></Card>
      )}
    </section>
  </div>);
}
