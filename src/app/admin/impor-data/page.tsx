"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, History, Loader2, Upload } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { parsePeopleCsv, parseXlsxToText, TEMPLATE_GURU, TEMPLATE_SISWA } from "@/lib/csv";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type ImportType = "guru" | "siswa";
interface ImportSummary {
  ok: boolean; type: ImportType; total: number; added: number; updated: number; skipped: number;
  errors: { line: number; message: string }[];
  savedFile?: { name: string; path: string } | null;
}
interface HistoryEntry {
  id: string; action: string | null; created_at: string | null;
  fileName: string; path: string | null; total: number; added: number; updated: number; skipped: number;
  signedUrl?: string;
}

export default function Page() {
  const [type, setType] = useState<ImportType>("guru");
  const [fileName, setFileName] = useState<string | null>(null);
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  // Riwayat impor: baris audit_logs import_master_* + tautan signed URL untuk berkas CSV asli.
  const loadHistory = useCallback(async () => {
    const sb = createClient();
    if (!sb) return;
    setHistoryBusy(true);
    try {
      const { data } = await sb.from("audit_logs").select("id,action,meta,created_at").like("action", "import_master_%").order("created_at", { ascending: false }).limit(10);
      const entries: HistoryEntry[] = await Promise.all(((data ?? []) as Record<string, unknown>[]).map(async (r) => {
        const meta = (typeof r.meta === "string" ? JSON.parse(r.meta) : (r.meta ?? {})) as Record<string, unknown>;
        const path = typeof meta.path === "string" ? meta.path : null;
        let signedUrl: string | undefined;
        if (path) {
          const { data: s } = await sb.storage.from("documents").createSignedUrl(path, 3600);
          signedUrl = s?.signedUrl ?? undefined;
        }
        return {
          id: String(r.id), action: r.action ? String(r.action) : null, created_at: r.created_at ? String(r.created_at) : null,
          fileName: String(meta.fileName ?? "data.csv"), path,
          total: Number(meta.total ?? 0), added: Number(meta.added ?? 0), updated: Number(meta.updated ?? 0), skipped: Number(meta.skipped ?? 0),
          signedUrl,
        };
      }));
      setHistory(entries);
    } catch { /* riwayat opsional */ }
    finally { setHistoryBusy(false); }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    (async () => {
      await loadHistory();
      if (!active) return;
    })();
    return () => { active = false; };
    // loadHistory membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [loadHistory]);

  const preview = useMemo(() => (csv ? parsePeopleCsv(csv) : { rows: [], errors: [], headers: [] }), [csv]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null); setSummary(null);
    const isXlsx = /\.xlsx$/i.test(file.name) || file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const isDelimited = /\.(csv|tsv|txt)$/i.test(file.name) || file.type === "text/csv" || file.type === "text/tab-separated-values" || file.type === "text/plain";
    if (!isXlsx && !isDelimited) {
      setError("Berkas harus berupa CSV/TSV (simpan dari Excel dengan Save As → CSV) atau tabel Excel .xlsx.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) { setError("Berkas melebihi 10 MB."); return; }
    try {
      const text = isXlsx ? await parseXlsxToText(await file.arrayBuffer()) : await file.text();
      setFileName(file.name);
      setCsv(text);
      // Gulir ke pratinjau agar tombol impor langsung terlihat (sering terlewat di bawah).
      window.setTimeout(() => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    } catch {
      setError("Berkas tidak dapat dibaca. Coba simpan ulang sebagai CSV (Save As → CSV) atau .xlsx dari Excel/Google Sheets, lalu unggah kembali.");
    }
  };

  const [importProgress, setImportProgress] = useState<string | null>(null);

  const runImport = async () => {
    const allRows = preview.rows;
    if (allRows.length === 0) return;
    setBusy(true); setError(null); setSummary(null); setImportProgress(null);
    const BATCH = 20;
    const batches: (typeof allRows)[] = [];
    for (let i = 0; i < allRows.length; i += BATCH) batches.push(allRows.slice(i, i + BATCH));
    const accumulated: ImportSummary = {
      ok: true, type, total: allRows.length, added: 0, updated: 0, skipped: preview.errors.length,
      errors: preview.errors.map((e) => ({ line: e.line, message: e.message })), savedFile: null,
    };
    try {
      for (let b = 0; b < batches.length; b++) {
        setImportProgress(`Mengimpor batch ${b + 1} dari ${batches.length}…`);
        const res = await fetch("/api/admin/master-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type,
            rows: batches[b],
            archive: b === 0,
            csv: b === 0 ? csv : "",
            fileName,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as ImportSummary & { error?: string };
        if (!res.ok) throw new Error(data?.error || "Gagal mengimpor data.");
        accumulated.added += Number(data.added ?? 0);
        accumulated.updated += Number(data.updated ?? 0);
        accumulated.skipped += Number(data.skipped ?? 0);
        if (Array.isArray(data.errors)) accumulated.errors.push(...data.errors);
        if (b === 0 && data.savedFile) accumulated.savedFile = data.savedFile;
      }
      setSummary(accumulated);
      await loadHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengimpor data.");
      if (accumulated.added + accumulated.updated > 0) setSummary(accumulated);
    } finally { setBusy(false); setImportProgress(null); }
  };

  const downloadTemplate = () => {
    const content = type === "guru" ? TEMPLATE_GURU : TEMPLATE_SISWA;
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = type === "guru" ? "template-data-guru.csv" : "template-data-siswa.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <AdminPageHeader title="Impor Data Calon Pengguna" description="Unggah berkas CSV berisi identitas calon pengguna (dewan guru/tenaga kependidikan dan siswa aktif) agar data induk selalu mutakhir. Data ini dipakai untuk verifikasi saat registrasi akun." />

      <div className="grid max-w-4xl gap-4">
        <Card className="border bg-white p-5">
          <h2 className="font-bold text-navy-deep">1. Pilih jenis data</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Jenis data">
            {([{ id: "guru", label: "Dewan Guru / Tenaga Kependidikan", hint: "identitas: nama + NUPTK/NIK" }, { id: "siswa", label: "Siswa Aktif", hint: "identitas: nama + NISN (+ kelas opsional)" }] as const).map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={type === o.id} onClick={() => { setType(o.id); setSummary(null); setCsv(""); setFileName(null); }} className={`rounded-xl border p-4 text-left transition-all duration-300 ${type === o.id ? "border-royal bg-royal/5 ring-1 ring-royal/30" : "hover:border-royal/40"}`}>
                <span className="block font-bold text-navy-deep">{o.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{o.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-cream p-3 text-xs text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-soft" aria-hidden /> Alumni tidak termasuk impor ini. Baris ber-NISN alumni akan dilewati otomatis agar status kelulusannya tidak berubah.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={downloadTemplate}><Download className="h-4 w-4" aria-hidden /> Unduh Templat CSV {type === "guru" ? "Guru/Tendik" : "Siswa"}</Button>
        </Card>

        <Card className="border bg-white p-5">
          <h2 className="font-bold text-navy-deep">2. Unggah berkas CSV</h2>
          <div
            className={`mt-3 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-royal bg-royal/5" : "border-royal/25"}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void readFile(e.dataTransfer.files?.[0]); }}
          >
            <FileSpreadsheet className="mx-auto h-9 w-9 text-royal" aria-hidden />
            <p className="mt-2 font-semibold text-navy-deep">Seret & letakkan CSV di sini, atau pilih berkas</p>
            <p className="mt-1 text-xs text-muted-foreground">Maks 10 MB · kolom: {type === "guru" ? "nama, NUPTK" : "nama, NISN, kelas (opsional)"} · berkas CSV/TSV (pemisah koma, titik koma, atau tab) atau tabel Excel .xlsx</p>
            <p className="mt-1 text-xs font-medium text-amber-800">Penting di Excel: format kolom NISN/NUPTK sebagai <strong>Teks</strong> sebelum mengetiknya, agar angka nol di depan (mis. 0123…) tidak hilang. NISN 9 digit tanpa nol di depan akan dipulihkan otomatis menjadi 10 digit.</p>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" aria-label="Pilih berkas CSV" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ""; }} />
            <Button type="button" variant="outline" className="mt-3" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" aria-hidden /> Pilih Berkas CSV</Button>
            {fileName && <p className="mt-2 text-sm font-medium text-royal">{fileName}</p>}
          </div>
          {csv && preview.rows.length === 0 && (
            <div role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">Berkas “{fileName ?? "CSV"}” terbaca, tetapi tidak ada baris data yang siap diimpor.</p>
              <ul className="mt-1 grid gap-0.5 text-xs">
                {preview.errors.slice(0, 5).map((e, i) => <li key={i}>Baris {e.line}: {e.message}</li>)}
              </ul>
              <p className="mt-1.5 text-xs">Pastikan berkas berisi baris judul kolom (<strong>nama</strong> dan <strong>{type === "guru" ? "NUPTK/NIK" : "NISN"}</strong>) diikuti baris data. Unduh templat pada langkah 1 bila perlu, isi datanya, lalu unggah kembali.</p>
            </div>
          )}
          {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </Card>

        {preview.rows.length > 0 && (
          <div ref={previewRef} className="scroll-mt-24">
          <Card className="border-2 border-royal/30 bg-white p-5 shadow-lg shadow-royal/10">
            <h2 className="font-bold text-navy-deep">3. Pratinjau & impor</h2>
            <p className="mt-1 text-sm text-muted-foreground">{preview.rows.length} baris siap diimpor{preview.errors.length ? ` · ${preview.errors.length} baris bermasalah` : ""}.</p>
            <div className="mt-3 max-h-64 overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-cream"><tr className="text-left"><th className="px-3 py-2">Baris</th><th className="px-3 py-2">Nama</th><th className="px-3 py-2">{type === "guru" ? "NUPTK/NIK" : "NISN"}</th>{type === "siswa" && <th className="px-3 py-2">Kelas</th>}</tr></thead>
                <tbody>
                  {preview.rows.slice(0, 50).map((r) => (
                    <tr key={r.line} className="border-t"><td className="px-3 py-1.5 text-muted-foreground">{r.line}</td><td className="px-3 py-1.5">{r.name}</td><td className="px-3 py-1.5 font-mono text-xs">{r.identity}</td>{type === "siswa" && <td className="px-3 py-1.5">{r.className ?? "-"}</td>}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.errors.length > 0 && (
              <ul className="mt-3 grid gap-1 text-xs text-amber-800">{preview.errors.slice(0, 8).map((e, i) => <li key={i}>Baris {e.line}: {e.message}</li>)}</ul>
            )}
            <Button className="mt-4" disabled={busy} onClick={runImport}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {importProgress ?? "Mengimpor…"}</> : <><Upload className="h-4 w-4" aria-hidden /> Impor ke Database</>}</Button>
            <p className="mt-2 text-xs text-muted-foreground">Tekan tombol ini untuk benar-benar menyimpan {preview.rows.length} baris ke database. Memilih berkas saja belum menyimpan apa pun.</p>
          </Card>
          </div>
        )}

        {summary && (
          <Card className="border border-emerald-200 bg-emerald-50 p-5">
            <h2 className="flex items-center gap-2 font-bold text-emerald-900"><CheckCircle2 className="h-5 w-5" aria-hidden /> Impor selesai</h2>
            <p className="mt-1 text-sm text-emerald-800">
              {summary.total} baris diproses · <strong>{summary.added} ditambahkan</strong> · <strong>{summary.updated} diperbarui</strong> · {summary.skipped} dilewati{summary.errors.length ? ` · ${summary.errors.length} catatan` : ""}.
            </p>
            {summary.errors.length > 0 && (
              <ul className="mt-2 grid gap-1 text-xs text-amber-900">{summary.errors.slice(0, 10).map((e, i) => <li key={i}>Baris {e.line}: {e.message}</li>)}</ul>
            )}
            <p className="mt-2 text-xs text-emerald-800">Data langsung dipakai verifikasi registrasi akun. Periksa Admin → Data Guru / Data Siswa untuk melihat hasilnya.</p>
            <p className="mt-1 text-xs text-emerald-800">{summary.savedFile ? `Berkas CSV asli tersimpan di arsip dokumen privat sebagai “${summary.savedFile.name}” dan dapat dibuka dari Riwayat impor di bawah.` : "Berkas CSV asli tidak terarsip pada impor ini; data hasil impor tetap tersimpan di database."}</p>
          </Card>
        )}

        <Card className="border bg-white p-5">
          <h2 className="flex items-center gap-2 font-bold text-navy-deep"><History className="h-5 w-5 text-royal" aria-hidden /> Riwayat impor &amp; berkas terunggah</h2>
          <p className="mt-1 text-xs text-muted-foreground">Berkas CSV asli disimpan privat di arsip dokumen (bucket documents). Tautan buka berlaku 1 jam dan hanya untuk administrator yang berhak.</p>
          {historyBusy && history.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Memuat riwayat…</p>
          ) : history.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Belum ada impor yang tercatat.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {history.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-cream px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-navy-deep">{h.fileName} <span className="font-normal text-muted-foreground">· {h.action === "import_master_guru" ? "Guru/Tendik" : "Siswa"}</span></span>
                    <span className="block text-xs text-muted-foreground">{h.created_at ? new Date(h.created_at).toLocaleString("id-ID") : "-"} · {h.total} baris · {h.added} ditambah · {h.updated} diperbarui · {h.skipped} dilewati</span>
                  </span>
                  {h.signedUrl ? (
                    <a href={h.signedUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-royal underline">Lihat CSV</a>
                  ) : (
                    <span className="text-xs text-muted-foreground">{h.path ? "Tautan tidak tersedia" : "Berkas tidak terarsip"}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
