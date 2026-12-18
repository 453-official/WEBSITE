"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, HelpCircle, Trophy } from "lucide-react";
import { useStudent } from "@/components/student/student-context";
import { StudentLoading, StudentEmpty, StudentError, SectionTitle } from "@/components/student/student-states";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface QuizQuestion { q: string; options: string[] }
interface Quiz { id: string; title: string; subject: string | null; createdAt: string | null; questions: QuizQuestion[] }
interface Attempt { id: string; quiz_id: string; score: number | null; correct_count: number | null; total_count: number | null; submitted_at: string | null }

export default function Inner() {
  const { data, loading, error, reload } = useStudent();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ score: number; correctCount: number; totalCount: number } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/student/quiz", { cache: "no-store" });
      const payload = (await res.json().catch(() => ({}))) as { quizzes?: Quiz[]; attempts?: Attempt[]; error?: string };
      if (!res.ok) throw new Error(payload.error || "Gagal memuat kuis.");
      setQuizzes(payload.quizzes ?? []);
      setAttempts(payload.attempts ?? []);
    } catch (e) { setLoadError(e instanceof Error ? e.message : "Gagal memuat kuis."); }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [load]);

  if (loading) return <StudentLoading label="Memuat kuis…" />;
  if (error) return <StudentError message={error} onRetry={reload} />;
  if (data?.student.isSimulation) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <SectionTitle title="Kuis" />
        <StudentEmpty title="Mode simulasi" description="Kuis nyata tersedia setelah akun siswa tertaut ke data induk sekolah. Halaman ini tidak menampilkan soal contoh." />
      </div>
    );
  }

  const selected = quizzes.find((q) => q.id === selectedId) ?? null;
  const latestByQuiz = new Map<string, Attempt>();
  for (const a of attempts) if (!latestByQuiz.has(a.quiz_id)) latestByQuiz.set(a.quiz_id, a);

  const submit = async () => {
    if (!selected) return;
    setBusy(true); setLoadError(null);
    try {
      const ordered = selected.questions.map((_, i) => answers[i] ?? -1);
      const res = await fetch("/api/student/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: selected.id, answers: ordered }),
      });
      const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; score?: number; correctCount?: number; totalCount?: number; error?: string };
      if (!res.ok || payload.ok === false) throw new Error(payload.error || "Gagal mengumpulkan jawaban.");
      setResult({ score: Number(payload.score ?? 0), correctCount: Number(payload.correctCount ?? 0), totalCount: Number(payload.totalCount ?? 0) });
      await load();
    } catch (e) { setLoadError(e instanceof Error ? e.message : "Gagal mengumpulkan jawaban."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <SectionTitle title="Kuis" />
      <p className="text-sm text-muted-foreground">Kuis dari guru untuk kelasmu. Nilai tersimpan otomatis ke riwayat nilai setelah dikerjakan.</p>
      {loadError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

      {!selected ? (
        quizzes.length === 0 ? <StudentEmpty title="Belum ada kuis" description="Kuis dari guru untuk kelasmu akan tampil di sini." /> : (
          <div className="grid gap-3 sm:grid-cols-2">
            {quizzes.map((q) => {
              const latest = latestByQuiz.get(q.id);
              return (
                <Card key={q.id} className="border bg-white p-4">
                  <div className="flex items-start gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-royal/10 text-royal"><HelpCircle className="h-4 w-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug text-navy-deep">{q.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{q.subject ?? "-"} · {q.questions.length} soal{latest ? ` · Terakhir: ${latest.score ?? "-"} (${latest.correct_count ?? 0}/${latest.total_count ?? 0})` : " · Belum dikerjakan"}</span>
                    </span>
                  </div>
                  <Button size="sm" className="mt-3" onClick={() => { setSelectedId(q.id); setAnswers({}); setResult(null); setLoadError(null); }}>
                    {latest ? "Kerjakan ulang" : "Kerjakan"}
                  </Button>
                </Card>
              );
            })}
          </div>
        )
      ) : result ? (
        <Card className="border border-emerald-200 bg-emerald-50 p-6 text-center">
          <Trophy className="mx-auto h-10 w-10 text-emerald-600" aria-hidden />
          <h3 className="mt-2 text-lg font-bold text-emerald-900">Nilai kuis Anda: {result.score}</h3>
          <p className="mt-1 text-sm text-emerald-800">Benar {result.correctCount} dari {result.totalCount} soal. Nilai ini tersimpan sebagai riwayat nilai ({selected.title}).</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={() => { setSelectedId(null); setResult(null); }}>Kembali ke daftar kuis</Button>
            <Link href="/siswa/nilai" className="inline-flex items-center rounded-lg border px-3 py-2 text-sm font-semibold text-royal hover:bg-white">Lihat riwayat nilai</Link>
          </div>
        </Card>
      ) : (
        <Card className="border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-navy-deep">{selected.title}</h3>
            <Button variant="outline" size="sm" onClick={() => setSelectedId(null)}>Kembali</Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{selected.subject ?? "-"} · {selected.questions.length} soal · Pilih satu jawaban pada tiap nomor, lalu kumpulkan.</p>
          <ol className="mt-4 grid gap-5">
            {selected.questions.map((item, qi) => (
              <li key={qi}>
                <p className="font-semibold text-navy-deep">{qi + 1}. {item.q}</p>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {item.options.map((opt, oi) => {
                    const active = answers[qi] === oi;
                    return (
                      <button key={oi} type="button" onClick={() => setAnswers({ ...answers, [qi]: oi })} aria-pressed={active} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${active ? "border-royal bg-royal/10 font-semibold text-royal" : "border-slate-200 text-navy-deep hover:border-royal/40"}`}>
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold ${active ? "border-royal bg-royal text-white" : "border-slate-300 text-muted-foreground"}`}>{String.fromCharCode(65 + oi)}</span>
                        <span className="min-w-0 flex-1">{opt}</span>
                        {active && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          <Button className="mt-5" onClick={() => void submit()} disabled={busy || Object.keys(answers).length < selected.questions.length}>
            {busy ? "Menilai…" : "Kumpulkan jawaban"}
          </Button>
          {Object.keys(answers).length < selected.questions.length && <span className="ml-3 text-xs text-muted-foreground">Jawab semua soal untuk mengumpulkan ({Object.keys(answers).length}/{selected.questions.length}).</span>}
        </Card>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ClipboardList className="h-3.5 w-3.5" aria-hidden /> Tugas tertulis tetap dikumpulkan lewat menu Tugas.</p>
    </div>
  );
}
