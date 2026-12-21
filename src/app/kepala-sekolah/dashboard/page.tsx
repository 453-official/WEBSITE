"use client";
import { Users, GraduationCap, CheckCircle2, Thermometer, CalendarCheck, Ban, Award, ClipboardList, RefreshCw, ArrowRight, Megaphone, StickyNote } from "lucide-react";
import Link from "next/link";
import { KsShellRoute } from "@/components/kepala-sekolah/ks-shell-route";
import { useKs } from "@/components/kepala-sekolah/ks-context";
import { KsLoading, KsEmpty, KsError, KsStat, KsTitle } from "@/components/kepala-sekolah/ks-states";
import { Card } from "@/components/ui/card";
import { SikandaSwitch } from "@/components/school/sikanda-switch";
export default function Page() { return <KsShellRoute><Inner /></KsShellRoute>; }
function Inner() {
  const { data, loading, error, reload } = useKs();
  if (loading) return <KsLoading label="Memuat dashboard kepala sekolah…" />; if (error) return <KsError message={error} onRetry={reload} />; if (!data) return <KsEmpty title="Data sekolah belum tersedia" />;
  if (!data.sync.connected) return <KsEmpty title="Ringkasan sekolah belum tersedia" description="Akun ini belum memiliki akses ringkasan sekolah atau data belum tertaut. Hubungi administrator bila seharusnya Anda berperan sebagai kepala sekolah." />;
  const a = data.attendancePeriod; const total = a.hadir + a.sakit + a.izin + a.alpa; const pct = total ? Math.round((a.hadir / total) * 100) : 0;
  return (<div className="mx-auto max-w-6xl space-y-6">
    {data.headmaster.isSimulation && (<div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>Simulasi Fase 1.</strong> Data lintas kelas contoh & difilter cakupan sekolah; belum terhubung backend. Angka resmi (siswa/GTY) dari data sekolah; sisanya disinkronkan sistem.</div>)}

    {/* Peralihan satu tombol ke SiKANDA (tanpa layar SSO) */}
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">
      <p className="text-sm text-muted-foreground">Pindah ke aplikasi operasional sekolah tanpa login ulang.</p>
      <SikandaSwitch />
    </div>
    {/* Header info periode */}
    <Card className="flex flex-wrap items-center justify-between gap-2 border bg-white p-4 text-sm"><span><strong className="text-navy-deep">Periode aktif:</strong> {data.period}</span><span className="inline-flex items-center gap-1.5 text-muted-foreground"><RefreshCw className="h-3.5 w-3.5" /> Sistem: {data.sync.connected ? "Terhubung" : "Belum terhubung"} · sumber {data.sync.sourceApps} · sinkron {data.sync.lastSyncedAt ? new Date(data.sync.lastSyncedAt).toLocaleString("id-ID") : "—"}</span></Card>

    {/* Ringkasan eksekutif */}
    <section aria-label="Ringkasan eksekutif sekolah"><KsTitle title="Ringkasan Eksekutif Sekolah" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KsStat label="Total siswa" value={data.totalStudents} hint="seluruh kelas/tingkat" />
        <KsStat label="Guru (GTY)" value={data.guruCount} hint="tenaga pengajar" />
        <KsStat label="Wali kelas" value={data.waliKelasCount} hint="rombel binaan" />
        <KsStat label="Rombel" value={data.classes.length} hint="kelas aktif" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Hadir</div><p className="mt-1 text-lg font-bold text-navy-deep">{a.hadir}<span className="ml-1 text-xs text-muted-foreground">hari ini {data.attendanceToday.hadir}</span></p></Card>
        <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Thermometer className="h-3.5 w-3.5 text-amber-600" /> Sakit</div><p className="mt-1 text-lg font-bold text-navy-deep">{a.sakit}</p></Card>
        <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarCheck className="h-3.5 w-3.5 text-sky-600" /> Izin</div><p className="mt-1 text-lg font-bold text-navy-deep">{a.izin}</p></Card>
        <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Ban className="h-3.5 w-3.5 text-red-600" /> Alpa</div><p className="mt-1 text-lg font-bold text-navy-deep">{a.alpa}</p></Card>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <KsStat label="Kehadiran periode" value={total ? `${pct}%` : "—"} hint={`hadir ${a.hadir}/${total}`} />
        <KsStat label="Capaian akademik" value={data.academicAvg ?? "—"} hint="rerata school-wide" />
        <KsStat label="Progres rapor" value={`${Math.round(data.reportCompletion * 100)}%`} hint="penyelesaian rapor" />
      </div>
    </section>

    {/* Pantauan per kelas */}
    <section aria-label="Pantauan per kelas"><KsTitle title="Pantauan Per Kelas & Rekap" action={<Link href="/kepala-sekolah/kelas" className="text-sm font-semibold text-royal hover:underline">Buka</Link>} />
      {data.classes.length === 0 ? <KsEmpty title="Belum ada data kelas" description="Performa tiap kelas akan tampil setelah disinkronkan dari sistem." /> : <Card className="overflow-x-auto border bg-white p-0"><table className="w-full min-w-[640px] text-sm"><thead className="bg-cream"><tr><th className="px-3 py-2 text-left">Kelas</th><th className="px-3 py-2">Siswa</th><th className="px-3 py-2">Hadir</th><th className="px-3 py-2">Tugas</th><th className="px-3 py-2">Nilai</th><th className="px-3 py-2">Rapor</th><th className="px-3 py-2"></th></tr></thead><tbody>{data.classes.map((c) => <tr key={c.id} className="border-t"><td className="px-3 py-2 font-semibold text-navy-deep">{c.className}</td><td className="px-3 py-2 text-center">{c.studentCount}</td><td className="px-3 py-2 text-center">{c.attendance.hadir}</td><td className="px-3 py-2 text-center">{c.tasksSubmitted}/{c.tasksTotal}</td><td className="px-3 py-2 text-center">{c.avgScore ?? "—"}</td><td className="px-3 py-2 text-center">{Math.round(c.reportCompletion * 100)}%</td><td className="px-3 py-2"><Link href={`/kepala-sekolah/kelas#${c.id}`} className="text-royal hover:underline"><ArrowRight className="h-4 w-4" /></Link></td></tr>)}</tbody></table></Card>}
    </section>

    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-label="Pengumuman"><KsTitle title="Pengumuman Tingkat Sekolah" action={<Link href="/kepala-sekolah/pengumuman" className="text-sm font-semibold text-royal hover:underline">Kelola</Link>} />{data.announcements.length === 0 ? <KsEmpty title="Belum ada pengumuman" /> : <Card className="border bg-white p-4"><ul className="grid gap-2">{data.announcements.slice(0, 4).map((x) => <li key={x.id} className="flex gap-2 text-sm"><Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-royal" /><span><span className="block font-semibold text-navy-deep">{x.title}</span><span className="text-xs text-muted-foreground">{x.body}</span></span></li>)}</ul></Card>}</section>
      <section aria-label="Catatan pimpinan"><KsTitle title="Kebijakan / Catatan Pimpinan" />{data.leadershipNotes.length === 0 ? <KsEmpty title="Belum ada catatan" /> : <Card className="border bg-white p-4"><ul className="grid gap-2">{data.leadershipNotes.slice(0, 4).map((n) => <li key={n.id} className="flex gap-2 text-sm"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-royal" /><span><span className="block font-semibold text-navy-deep">{n.title}</span><span className="text-xs text-muted-foreground">{n.target}</span></span></li>)}</ul></Card>}</section>
    </div>
    <p className="text-xs text-muted-foreground"><GraduationCap className="mr-1 inline h-3.5 w-3.5" /> Guru (GTY) {data.guruCount} · Total siswa {data.totalStudents} · {data.period}{data.headmaster.isSimulation ? " · data contoh (simulasi) sampai akun kepala sekolah terhubung ke data sungguhan" : ""}.</p>
  </div>);
}
