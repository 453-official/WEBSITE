"use client";
import Link from "next/link";
import { Users, CheckCircle2, Thermometer, CalendarCheck, Ban, ClipboardList, Award, RefreshCw, StickyNote, Megaphone, ArrowRight } from "lucide-react";
import { useWali } from "@/components/wali-kelas/wali-context";
import { WaliShellRoute } from "@/components/wali-kelas/wali-shell-route";
import { WaliLoading, WaliEmpty, WaliError, WaliStat, WaliTitle } from "@/components/wali-kelas/wali-states";
import { Card } from "@/components/ui/card";
import { SikandaSwitch } from "@/components/school/sikanda-switch";

export default function Page() { return <WaliShellRoute><Dashboard /></WaliShellRoute>; }

function Dashboard() {
  const { data, loading, error, reload } = useWali();
  if (loading) return <WaliLoading label="Memuat dashboard wali kelas…" />;
  if (error) return <WaliError message={error} onRetry={reload} />;
  if (!data) return <WaliEmpty title="Data kelas belum tersedia" />;
  if (!data.className) return <WaliEmpty title="Akun belum ditautkan ke kelas binaan" description="Hubungi administrator untuk menautkan akun Anda sebagai wali kelas pada rombel yang sesuai. Setelah tertaut, data siswa, presensi, dan rapor kelas Anda tampil otomatis di sini." />;

  const total = data.attendancePeriod.hadir + data.attendancePeriod.sakit + data.attendancePeriod.izin + data.attendancePeriod.alpa;
  const pct = total ? Math.round((data.attendancePeriod.hadir / total) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {data.wali.isSimulation && (<div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>Simulasi Fase 1.</strong> Data kelas binaan contoh & difilter kelas wali; belum terhubung backend. Tidak ada siswa sungguhan.</div>)}

      {/* Peralihan satu tombol ke SiKANDA (tanpa layar SSO) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">
        <p className="text-sm text-muted-foreground">Pindah ke aplikasi operasional sekolah tanpa login ulang.</p>
        <SikandaSwitch />
      </div>

      {/* Ringkasan kelas binaan */}
      <section aria-label="Ringkasan kelas binaan">
        <WaliTitle title={`Kelas Binaan: ${data.className}`} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <WaliStat label="Jumlah siswa" value={data.students.length} hint="kelas binaan" />
          <WaliStat label="Kehadiran periode" value={total ? `${pct}%` : "—"} hint={`hadir ${data.attendancePeriod.hadir}/${total}`} />
          <WaliStat label="Tugas dikumpulkan" value={`${data.tasksSubmittedTotal}/${data.tasksTotalTotal}`} hint="siswa" />
          <WaliStat label="Siswa dinilai" value={data.gradedStudents} hint="rapor/nilai" />
        </div>
        {/* rekap kehadiran */}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Hadir</div><p className="mt-1 text-lg font-bold text-navy-deep">{data.attendancePeriod.hadir}<span className="ml-1 text-xs text-muted-foreground">hari ini {data.attendanceToday.hadir}</span></p></Card>
          <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Thermometer className="h-3.5 w-3.5 text-amber-600" /> Sakit</div><p className="mt-1 text-lg font-bold text-navy-deep">{data.attendancePeriod.sakit}<span className="ml-1 text-xs text-muted-foreground">hari ini {data.attendanceToday.sakit}</span></p></Card>
          <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarCheck className="h-3.5 w-3.5 text-sky-600" /> Izin</div><p className="mt-1 text-lg font-bold text-navy-deep">{data.attendancePeriod.izin}<span className="ml-1 text-xs text-muted-foreground">hari ini {data.attendanceToday.izin}</span></p></Card>
          <Card className="border bg-white p-3"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Ban className="h-3.5 w-3.5 text-red-600" /> Alpa</div><p className="mt-1 text-lg font-bold text-navy-deep">{data.attendancePeriod.alpa}<span className="ml-1 text-xs text-muted-foreground">hari ini {data.attendanceToday.alpa}</span></p></Card>
        </div>
        {/* status pembaruan data dari sistem terhubung */}
        <Card className="mt-3 flex flex-wrap items-center gap-2 border bg-white p-3 text-sm"><RefreshCw className="h-4 w-4 text-royal" aria-hidden /><span className="text-muted-foreground">Status pembaruan data dari sistem terhubung:</span><span className={data.sync.connected ? "font-semibold text-emerald-700" : "font-semibold text-slate-600"}>{data.sync.connected ? "Terhubung" : "Belum terhubung"}</span><span className="text-xs text-muted-foreground">· sumber {data.sync.sourceApps} · sinkron terakhir {data.sync.lastSyncedAt ? new Date(data.sync.lastSyncedAt).toLocaleString("id-ID") : "—"}</span></Card>
      </section>

      {/* Daftar siswa & pantauan akademik */}
      <section aria-label="Daftar siswa">
        <WaliTitle title="Daftar Siswa & Pantauan Akademik" action={<Link href="/wali-kelas/siswa" className="text-sm font-semibold text-royal hover:underline">Buka daftar</Link>} />
        {data.students.length === 0 ? <WaliEmpty title="Belum ada siswa" description="Daftar siswa kelas binaan akan tampil setelah disinkronkan dari sistem." /> : (
          <Card className="overflow-x-auto border bg-white p-0"><table className="w-full min-w-[640px] text-sm"><thead className="bg-cream"><tr><th className="px-3 py-2 text-left">Nama</th><th className="px-3 py-2">Kehadiran</th><th className="px-3 py-2">Tugas</th><th className="px-3 py-2">Nilai</th><th className="px-3 py-2"></th></tr></thead><tbody>{data.students.slice(0, 8).map((s) => <tr key={s.id} className="border-t"><td className="px-3 py-2 font-semibold text-navy-deep">{s.name}</td><td className="px-3 py-2 text-center">{s.attendance.hadir}/{s.attendance.hadir + s.attendance.sakit + s.attendance.izin + s.attendance.alpa}</td><td className="px-3 py-2 text-center">{s.tasksSubmitted}/{s.tasksTotal}</td><td className="px-3 py-2 text-center">{s.averageScore ?? "—"}</td><td className="px-3 py-2"><Link href={`/wali-kelas/siswa/${s.id}`} className="text-royal hover:underline"><ArrowRight className="h-4 w-4" /></Link></td></tr>)}</tbody></table></Card>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Catatan wali kelas */}
        <section aria-label="Catatan wali kelas"><WaliTitle title="Catatan Wali Kelas" action={<Link href="/wali-kelas/catatan" className="text-sm font-semibold text-royal hover:underline">Kelola</Link>} />
          {data.notes.length === 0 ? <WaliEmpty title="Belum ada catatan" description="Catatan wali kelas siswa/kelas akan tampil di sini." /> : <Card className="border bg-white p-4"><ul className="grid gap-2">{data.notes.slice(0, 4).map((n) => <li key={n.id} className="flex gap-2 text-sm"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-royal" /><span>{n.text}</span></li>)}</ul></Card>}
        </section>
        {/* Pengumuman kelas */}
        <section aria-label="Pengumuman kelas"><WaliTitle title="Pengumuman / Info Kelas" action={<Link href="/wali-kelas/pengumuman" className="text-sm font-semibold text-royal hover:underline">Semua</Link>} />
          {data.announcements.length === 0 ? <WaliEmpty title="Belum ada pengumuman" /> : <Card className="border bg-white p-4"><ul className="grid gap-2">{data.announcements.slice(0, 4).map((a) => <li key={a.id} className="flex gap-2 text-sm"><Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-royal" /><span><span className="block font-semibold text-navy-deep">{a.title}</span><span className="text-xs text-muted-foreground">{a.body}</span></span></li>)}</ul></Card>}
        </section>
      </div>
    </div>
  );
}
