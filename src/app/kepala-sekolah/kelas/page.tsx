"use client";
import { useMemo, useState } from "react"; import { Search } from "lucide-react";
import { KsShellRoute } from "@/components/kepala-sekolah/ks-shell-route"; import { useKs } from "@/components/kepala-sekolah/ks-context"; import { KsLoading, KsEmpty, KsTitle } from "@/components/kepala-sekolah/ks-states"; import { Card } from "@/components/ui/card";
export default function Page() { return <KsShellRoute><Inner /></KsShellRoute>; }
function headerRow(): string[] { return ["Kelas", "Wali Kelas", "Jumlah Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Tugas Terkumpul", "Total Tugas", "Rata-rata Nilai", "Progres Rapor (%)"]; }
function classRow(c: { className: string; waliKelasName?: string | null; studentCount: number; attendance: { hadir: number; sakit: number; izin: number; alpa: number }; tasksSubmitted: number; tasksTotal: number; avgScore: number | null; reportCompletion: number }): string[] {
  return [c.className, c.waliKelasName ?? "-", String(c.studentCount), String(c.attendance.hadir), String(c.attendance.sakit), String(c.attendance.izin), String(c.attendance.alpa), String(c.tasksSubmitted), String(c.tasksTotal), c.avgScore == null ? "-" : String(c.avgScore), String(Math.round(c.reportCompletion * 100))];
}
function downloadCsv(filename: string, rows: string[][]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const body = "\ufeff" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([body], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
function Inner() { const { data, loading } = useKs(); const [q, setQ] = useState(""); const classes = data?.classes ?? []; const filtered = useMemo(() => classes.filter((c) => c.className.toLowerCase().includes(q.toLowerCase()) || (c.waliKelasName ?? "").toLowerCase().includes(q.toLowerCase())), [classes, q]); if (loading) return <KsLoading />;
  return (<div className="mx-auto max-w-6xl space-y-4"><KsTitle title="Pantauan Per Kelas & Rekap Laporan" /><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kelas / wali…" className="rounded-lg border py-2 pl-9 pr-3 text-sm" /></div>
    {filtered.length === 0 ? <KsEmpty title="Belum ada data kelas" /> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((c) => <Card key={c.id} id={c.id} className="border bg-white p-4"><div className="flex items-center justify-between"><h3 className="font-bold text-navy-deep">{c.className}</h3><span className="text-xs text-muted-foreground">{c.studentCount} siswa</span></div><p className="mt-1 text-xs text-muted-foreground">Wali: {c.waliKelasName ?? "—"}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><dt className="text-muted-foreground">Hadir</dt><dd className="font-semibold">{c.attendance.hadir}</dd></div><div><dt className="text-muted-foreground">Tugas</dt><dd className="font-semibold">{c.tasksSubmitted}/{c.tasksTotal}</dd></div><div><dt className="text-muted-foreground">Nilai</dt><dd className="font-semibold">{c.avgScore ?? "—"}</dd></div><div><dt className="text-muted-foreground">Rapor</dt><dd className="font-semibold">{Math.round(c.reportCompletion * 100)}%</dd></div></dl>{c.homeroomNote && <p className="mt-2 text-xs text-muted-foreground">Catatan wali: {c.homeroomNote}</p>}<button type="button" onClick={() => downloadCsv(`rekap-kelas-${c.className.replace(/[^A-Za-z0-9]+/g, "-")}.csv`, [headerRow(), classRow(c)])} className="mt-3 rounded-lg border px-3 py-1.5 text-xs font-semibold text-royal hover:bg-cream">Unduh rekap kelas (CSV)</button></Card>)}</div>}
    <Card className="flex flex-wrap items-center justify-between gap-3 border bg-white p-4">
      <p className="text-sm text-muted-foreground"><strong className="text-navy-deep">Ekspor rekap laporan sekolah:</strong> unduh ringkasan seluruh kelas (sesuai hasil pencarian) sebagai berkas CSV yang dapat dibuka di Excel.</p>
      <button type="button" onClick={() => downloadCsv("rekap-semua-kelas.csv", [headerRow(), ...filtered.map(classRow)])} disabled={filtered.length === 0} className="rounded-lg bg-royal px-4 py-2 text-sm font-bold text-white hover:bg-royal/90 disabled:opacity-50">Unduh rekap semua kelas (CSV)</button>
    </Card></div>);
}
