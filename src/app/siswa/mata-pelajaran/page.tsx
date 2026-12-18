"use client";
import { BookOpen, FileText, ClipboardList, HelpCircle } from "lucide-react";
import { useStudent } from "@/components/student/student-context";
import { useSessionProfile } from "@/hooks/use-session-profile";
import { StudentLoading, StudentEmpty, StudentError, SectionTitle } from "@/components/student/student-states";
import { Card } from "@/components/ui/card";
export default function Page() {
  const { data, loading, error, reload } = useStudent();
  const session = useSessionProfile();
  if (loading) return <StudentLoading />; if (error) return <StudentError message={error} onRetry={reload} />;
  const subs = data?.subjects ?? [];
  const isAlumni = session?.activeCategoryCode === "ALUMNI";
  return (<div className="mx-auto max-w-5xl space-y-4">
    <SectionTitle title={isAlumni ? "Riwayat Pelajaran yang Ditempuh" : "Mata Pelajaran yang Kamu Ikuti"} />
    <p className="text-sm text-muted-foreground">{isAlumni ? "Riwayat mata pelajaran Anda selama bersekolah. Akun alumni tidak menerima tugas atau kuis baru." : <>Hanya mata pelajaran siswa sesi aktif. Akses cepat: materi, tugas + tenggat, kuis/ujian. {data?.student.isSimulation ? " (Simulasi.)" : ""}</>}</p>
    {subs.length === 0 ? <StudentEmpty title="Belum ada mata pelajaran" description="Mata pelajaran akan tampil setelah disinkronkan." /> : (
      <div className="grid gap-3 sm:grid-cols-2">{subs.map((s) => <Card key={s.id} id={s.id} className="border bg-white p-4">
        <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-royal" aria-hidden /><h3 className="font-bold text-navy-deep">{s.name}</h3></div>
        <p className="mt-1 text-xs text-muted-foreground">{s.teacher}{s.room ? ` · ${s.room}` : ""}{s.schedule ? ` · ${s.schedule}` : ""}</p>
        {!isAlumni && (
        <div className="mt-3 grid gap-1.5">
          <a href="#materi-belajar" className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-cream"><FileText className="h-4 w-4 text-royal" aria-hidden /> Materi ({s.materialsCount})</a>
          <a href="/siswa/tugas" className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-cream"><ClipboardList className="h-4 w-4 text-royal" aria-hidden /> Tugas belum ({s.assignmentsPending}) + tenggat</a>
          <a href="/siswa/kuis" className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-cream"><HelpCircle className="h-4 w-4 text-royal" aria-hidden /> Kuis / Ujian ({s.quizzesCount})</a>
        </div>
        )}
      </Card>)}</div>
    )}
    {!isAlumni && (
    <section id="materi-belajar" aria-label="Materi belajar" className="scroll-mt-24">
      <SectionTitle title="Materi Belajar" />
      {(data?.materials ?? []).length === 0 ? <StudentEmpty title="Belum ada materi" description="Materi dari guru akan tampil di sini setelah diterbitkan." /> : (
        <Card className="overflow-hidden border bg-white p-0"><ul className="divide-y">{(data?.materials ?? []).map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-royal/10 text-royal"><FileText className="h-4 w-4" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-navy-deep">{m.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{m.subject}{m.createdAt ? ` · ${new Date(m.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}` : ""}{m.description ? ` — ${m.description}` : ""}</span>
            </span>
            {m.fileUrl ? <a href={m.fileUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm font-semibold text-royal hover:underline">Buka materi</a> : <span className="shrink-0 text-xs italic text-muted-foreground">Tanpa berkas</span>}
          </li>
        ))}</ul></Card>
      )}
    </section>
    )}
  </div>);
}
