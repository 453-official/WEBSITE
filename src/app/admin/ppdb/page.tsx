"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getFirstRow, saveFirstRow } from "@/lib/services/settings-store";

interface Form { academic_year: string; quota_note: string; registration_url: string; contact_note: string; requirementsText: string; flowText: string; faqText: string; scheduleText: string }
const EMPTY: Form = { academic_year: "", quota_note: "", registration_url: "", contact_note: "", requirementsText: "", flowText: "", faqText: "", scheduleText: "" };

export default function Page() {
  const [f, setF] = useState<Form>(EMPTY);
  const [id, setId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    // Origin browser dibaca setelah mount (hindari hydration mismatch);
    // setState lewat microtask agar tidak sinkron di body effect.
    queueMicrotask(() => setOrigin(window.location.origin));
  }, []);

  useEffect(() => {
    getFirstRow<Record<string, unknown>>("ppdb_settings").then(({ id, row }) => {
      if (row) {
        const reqs = Array.isArray(row.requirements) ? (row.requirements as unknown[]).map(String).join("\n") : "";
        const flow = Array.isArray(row.flow) ? (row.flow as Record<string, unknown>[]).map((x) => `${String(x.title ?? "")} | ${String(x.description ?? "")}`).join("\n") : "";
        const faq = Array.isArray(row.faq) ? (row.faq as Record<string, unknown>[]).map((x) => `${String(x.q ?? "")} | ${String(x.a ?? "")}`).join("\n") : "";
        const schedule = Array.isArray(row.schedule) ? (row.schedule as Record<string, unknown>[]).map((x) => `${String(x.phase ?? "")} | ${String(x.start ?? "")} | ${String(x.end ?? "")} | ${String(x.description ?? "")}`.trim()).join("\n") : "";
        setF({
          academic_year: String(row.academic_year ?? ""), quota_note: String(row.quota_note ?? ""), registration_url: String(row.registration_url ?? ""),
          contact_note: String(row.contact_note ?? ""), requirementsText: reqs, flowText: flow, faqText: faq, scheduleText: schedule,
        });
      }
      setId(id);
    }).finally(() => setLoading(false));
  }, []);

  const set = (k: keyof Form, v: string) => setF((x) => ({ ...x, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setSaved(false); setError(null);
    try {
      const patch: Record<string, unknown> = {
        academic_year: f.academic_year || null,
        quota_note: f.quota_note || null,
        registration_url: f.registration_url || null,
        contact_note: f.contact_note || null,
        requirements: f.requirementsText.split("\n").map((s) => s.trim()).filter(Boolean),
        flow: f.flowText.split("\n").map((s) => s.trim()).filter(Boolean).map((line) => { const [title, ...rest] = line.split("|"); return { title: (title ?? "").trim(), description: rest.join("|").trim() }; }).filter((x) => x.title),
        faq: f.faqText.split("\n").map((s) => s.trim()).filter(Boolean).map((line) => { const [q, ...rest] = line.split("|"); return { q: (q ?? "").trim(), a: rest.join("|").trim() }; }).filter((x) => x.q),
        schedule: f.scheduleText.split("\n").map((s) => s.trim()).filter(Boolean).map((line) => { const parts = line.split("|").map((s) => s.trim()); return { phase: parts[0] ?? "", start: parts[1] ?? "", end: parts[2] ?? "", description: parts.slice(3).join(" | ") }; }).filter((x) => x.phase),
      };
      await saveFirstRow("ppdb_settings", patch, id);
      setSaved(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan."); }
    finally { setBusy(false); }
  };

  return (<><AdminPageHeader title="PPDB" description="Kelola informasi pendaftaran, kuota, tautan pendaftaran, persyaratan, alur, dan FAQ. Tersimpan ke Supabase." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <Card className="mb-4 max-w-3xl border bg-white p-5">
      <h2 className="font-bold text-navy-deep">Tautan Formulir (untuk dibagikan)</h2>
      <p className="mt-1 text-sm text-muted-foreground">Salin tautan berikut untuk dibagikan kepada calon pendaftar PPDB dan siswa aktif yang daftar ulang.</p>
      <div className="mt-3 grid gap-2">
        {[{ label: "Formulir PPDB (calon peserta didik baru)", path: "/ppdb" }, { label: "Formulir Daftar Ulang (siswa aktif)", path: "/daftar-ulang" }].map((l) => (
          <div key={l.path} className="flex flex-wrap items-center gap-2 rounded-xl border bg-cream px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold uppercase tracking-wider text-royal">{l.label}</span>
              <span className="block truncate text-sm font-medium text-navy-deep">{origin}{l.path}</span>
            </span>
            <Button type="button" size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`${origin}${l.path}`); setCopied(l.path); setTimeout(() => setCopied(null), 2000); } catch {} }}>{copied === l.path ? "Tersalin" : "Salin"}</Button>
            <Button type="button" size="sm" asChild><a href={l.path} target="_blank" rel="noopener noreferrer">Buka</a></Button>
          </div>
        ))}
      </div>
    </Card>
    <Card className="max-w-3xl border bg-white p-5"><form className="grid gap-3" onSubmit={save}>
      <label className="grid gap-1 text-sm"><span className="font-medium">Tahun ajaran PPDB</span><input value={f.academic_year} onChange={(e) => set("academic_year", e.target.value)} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Catatan kuota</span><textarea value={f.quota_note} onChange={(e) => set("quota_note", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" placeholder="Kuota resmi diisi administrator" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Tautan pendaftaran resmi</span><input value={f.registration_url} onChange={(e) => set("registration_url", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="https://…" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Catatan kontak PPDB</span><textarea value={f.contact_note} onChange={(e) => set("contact_note", e.target.value)} rows={2} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Jadwal tahapan PPDB (format: Fase | Mulai | Selesai | Keterangan, satu tahap per baris)</span><textarea value={f.scheduleText} onChange={(e) => set("scheduleText", e.target.value)} rows={5} className="rounded-lg border px-3 py-2" placeholder={"Pendaftaran | 1 Juli 2026 | 31 Juli 2026 | Gelombang 1\nPengumuman | 5 Agustus 2026 | 5 Agustus 2026"} disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Persyaratan (satu baris per dokumen)</span><textarea value={f.requirementsText} onChange={(e) => set("requirementsText", e.target.value)} rows={5} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">Alur Pendaftaran PPDB (tampil di halaman publik; format: Judul | Deskripsi, satu tahap per baris)</span><textarea value={f.flowText} onChange={(e) => set("flowText", e.target.value)} rows={5} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
      <label className="grid gap-1 text-sm"><span className="font-medium">FAQ (format: Pertanyaan | Jawaban, satu per baris)</span><textarea value={f.faqText} onChange={(e) => set("faqText", e.target.value)} rows={5} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
      <div className="flex items-center gap-3"><Button type="submit" disabled={busy || loading}>{busy ? "Menyimpan…" : "Simpan"}</Button>{saved && <span className="text-sm text-emerald-700">Tersimpan ke Supabase.</span>}</div>
    </form></Card></>);
}
