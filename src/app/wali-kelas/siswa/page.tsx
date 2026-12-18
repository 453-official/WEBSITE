"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { useWali } from "@/components/wali-kelas/wali-context";
import { WaliShellRoute } from "@/components/wali-kelas/wali-shell-route";
import { WaliLoading, WaliEmpty, WaliError, WaliTitle } from "@/components/wali-kelas/wali-states";
import { Card } from "@/components/ui/card";
export default function Page() { return <WaliShellRoute><Inner /></WaliShellRoute>; }
function Inner() {
  const { data, loading, error, reload } = useWali(); const [q, setQ] = useState(""); const [filter, setFilter] = useState("semua");
  const students = data?.students ?? [];
  const filtered = useMemo(() => students.filter((s) => (s.name.toLowerCase().includes(q.toLowerCase()) || s.nis.includes(q)) && (filter === "semua" || (filter === "belum_nilai" && s.averageScore == null) || (filter === "tugas_kurang" && s.tasksSubmitted < s.tasksTotal))), [students, q, filter]);
  if (loading) return <WaliLoading />; if (error) return <WaliError message={error} onRetry={reload} />;
  return (<div className="mx-auto max-w-6xl space-y-4">
    <WaliTitle title={`Daftar Siswa — ${data?.className ?? ""}`} />
    <div className="flex flex-wrap gap-2"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / NIS…" className="rounded-lg border py-2 pl-9 pr-3 text-sm" /></div><select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border px-3 py-2 text-sm"><option value="semua">Semua</option><option value="belum_nilai">Belum ada nilai</option><option value="tugas_kurang">Tugas kurang</option></select></div>
    {filtered.length === 0 ? <WaliEmpty title="Belum ada siswa" description="Daftar siswa kelas binaan akan tampil setelah disinkronkan." /> : <Card className="overflow-x-auto border bg-white p-0"><table className="w-full min-w-[640px] text-sm"><thead className="bg-cream"><tr><th className="px-3 py-2 text-left">Nama</th><th className="px-3 py-2 text-left">NIS/NISN</th><th className="px-3 py-2">Kehadiran</th><th className="px-3 py-2">Tugas</th><th className="px-3 py-2">Nilai</th><th className="px-3 py-2">Catatan</th><th className="px-3 py-2"></th></tr></thead><tbody>{filtered.map((s) => <tr key={s.id} className="border-t"><td className="px-3 py-2 font-semibold text-navy-deep">{s.name}</td><td className="px-3 py-2 text-xs">{s.nis}/{s.nisn}</td><td className="px-3 py-2 text-center">{s.attendance.hadir}/{s.attendance.hadir + s.attendance.sakit + s.attendance.izin + s.attendance.alpa}</td><td className="px-3 py-2 text-center">{s.tasksSubmitted}/{s.tasksTotal}</td><td className="px-3 py-2 text-center">{s.averageScore ?? "—"}</td><td className="px-3 py-2 text-center">{s.notesCount}</td><td className="px-3 py-2"><Link href={`/wali-kelas/siswa/${s.id}`} className="inline-flex items-center gap-1 text-royal hover:underline">Detail <ArrowRight className="h-4 w-4" /></Link></td></tr>)}</tbody></table></Card>}
  </div>);
}
