"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import {
  MAX_IMPORT_BYTES, dedupeEvents, inDateRange, parseCalendarFile, parsePdfText,
  parseSpreadsheetRows, sourceFromFileName, type ImportedEvent,
} from "@/lib/calendar-import";
import { calendarAdapter } from "@/lib/services/content-adapters";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const inputCls = "w-full rounded-lg border px-2.5 py-1.5 text-sm";

function defaultRange(): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const startYear = now.getMonth() + 1 >= 7 ? y : y - 1;
  return { from: `${startYear}-07-01`, to: `${startYear + 1}-06-30` };
}

/**
 * Impor kalender pendidikan (.ics/.csv/.json/.pdf/.xlsx).
 * Selalu draf: berkas diurai -> pratinjau (bisa diedit) -> baru diterapkan
 * saat tombol ditekan. Tidak pernah menghapus agenda yang ada.
 */
export function CalendarImport({ existing, onImported }: { existing: { title: string; date: string }[]; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportedEvent[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const [range, setRange] = useState(defaultRange);
  const [includeOutOfRange, setIncludeOutOfRange] = useState(false);

  const reset = () => { setFileName(""); setRows([]); setErrors([]); setReport(null); setIncludeOutOfRange(false); };

  const readFile = async (file: File) => {
    reset();
    setFileName(file.name);
    const source = sourceFromFileName(file.name);
    if (!source) { setErrors(["Format tidak didukung. Gunakan .ics, .csv, .json, .pdf, atau .xlsx."]); return; }
    if (file.size > MAX_IMPORT_BYTES) { setErrors(["Berkas terlalu besar (maksimum 2 MB)."]); return; }
    setBusy(true);
    try {
      if (source === "xlsx") {
        const XLSX = await import("xlsx");
        const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
        const parsed = parseSpreadsheetRows(data);
        setRows(parsed.events); setErrors(parsed.errors);
      } else if (source === "pdf") {
        const fd = new FormData();
        fd.set("file", file);
        const res = await fetch("/api/admin/calendar-import/parse", { method: "POST", body: fd });
        const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok || !json.text) { setErrors([json.error ?? "PDF tidak dapat dibaca."]); return; }
        const parsed = parsePdfText(json.text);
        setRows(parsed.events); setErrors(parsed.errors);
      } else {
        const parsed = parseCalendarFile(file.name, await file.text());
        setRows(parsed.events); setErrors(parsed.errors);
      }
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Gagal membaca berkas."]);
    } finally { setBusy(false); }
  };

  const inRange = useMemo(() => rows.filter((r) => includeOutOfRange || inDateRange(r, range.from, range.to)), [rows, range, includeOutOfRange]);
  const outOfRange = rows.length - rows.filter((r) => inDateRange(r, range.from, range.to)).length;
  const { unique, duplicates } = useMemo(() => dedupeEvents(inRange, existing), [inRange, existing]);

  const patchRow = (index: number, patch: Partial<ImportedEvent>) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const apply = async () => {
    if (!unique.length) return;
    if (!isSupabaseConfigured()) { setErrors(["Supabase belum dikonfigurasi; impor hanya bisa diterapkan di lingkungan produksi."]); return; }
    if (!window.confirm(`Tambahkan ${unique.length} agenda ke kalender? Agenda yang sudah ada tidak diubah/dihapus.`)) return;
    setApplying(true); setReport(null);
    let added = 0; const failed: string[] = [];
    for (const ev of unique) {
      try {
        await calendarAdapter.save({ id: "", title: ev.title, date: ev.date, endDate: ev.endDate, category: ev.category, description: ev.description, color: "#1e4fd6" });
        added += 1;
      } catch (e) {
        failed.push(`${ev.title}: ${e instanceof Error ? e.message : "gagal"}`);
      }
    }
    setApplying(false);
    setReport(`${added} agenda ditambahkan, ${duplicates.length + (unique.length - added)} dilewati${failed.length ? ` (${failed.length} gagal)` : ""}.`);
    if (failed.length) setErrors(failed.slice(0, 5));
    if (added) onImported();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Upload className="h-4 w-4" /> Impor kalender</Button></DialogTrigger>
      <DialogContent className="max-h-[88vh] max-w-4xl overflow-y-auto">
        <DialogTitle>Impor kalender pendidikan</DialogTitle>
        <p className="text-sm text-muted-foreground">
          Terima <strong>.ics</strong> (Google Calendar), <strong>.csv</strong>, <strong>.json</strong>, <strong>.pdf</strong> kalender dinas, dan <strong>.xlsx</strong>.
          Hasil selalu berupa pratinjau: periksa dan koreksi dulu, baru terapkan.
        </p>

        <label className="mt-3 grid gap-1 text-sm">
          <span className="font-medium">Berkas (maks. 2 MB)</span>
          <input
            type="file"
            accept=".ics,.ical,.csv,.json,.pdf,.xlsx"
            className="rounded-lg border px-3 py-2 text-sm"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }}
          />
          {fileName && <span className="text-xs text-muted-foreground">Dipilih: {fileName}</span>}
        </label>

        <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <label className="grid gap-1"><span className="font-medium">Rentang dari</span>
            <input type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className={inputCls} /></label>
          <label className="grid gap-1"><span className="font-medium">s.d.</span>
            <input type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className={inputCls} /></label>
          <label className="flex items-center gap-2 pb-1.5">
            <input type="checkbox" checked={includeOutOfRange} onChange={(e) => setIncludeOutOfRange(e.target.checked)} />
            Sertakan agenda di luar rentang
          </label>
        </div>

        {busy && <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Membaca berkas…</p>}

        {errors.length > 0 && (
          <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden /> Catatan pembacaan</p>
            <ul className="mt-1 grid list-disc gap-0.5 pl-5">{errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}

        {rows.length > 0 && (
          <>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-cream px-2.5 py-1 font-semibold text-navy-deep">{rows.length} terbaca</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800">{unique.length} baru</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{duplicates.length} duplikat (dilewati)</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-900">{outOfRange} di luar rentang{includeOutOfRange ? " (disertakan)" : " (dilewati)"}</span>
            </div>

            <Card className="mt-3 overflow-x-auto border bg-white p-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-cream">
                  <tr>
                    <th className="px-3 py-2 text-left">Judul (bisa diedit)</th>
                    <th className="px-3 py-2 text-left">Tanggal</th>
                    <th className="px-3 py-2 text-left">Selesai</th>
                    <th className="px-3 py-2 text-left">Kategori</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const outside = !inDateRange(r, range.from, range.to);
                    return (
                      <tr key={`${r.uid ?? r.title}-${i}`} className={outside ? "border-t bg-amber-50/60" : "border-t"}>
                        <td className="px-3 py-1.5"><input aria-label={`Judul baris ${i + 1}`} value={r.title} onChange={(e) => patchRow(i, { title: e.target.value })} className={inputCls} /></td>
                        <td className="px-3 py-1.5"><input aria-label={`Tanggal baris ${i + 1}`} type="date" value={r.date} onChange={(e) => patchRow(i, { date: e.target.value })} className={inputCls} /></td>
                        <td className="px-3 py-1.5"><input aria-label={`Tanggal selesai baris ${i + 1}`} type="date" value={r.endDate ?? ""} onChange={(e) => patchRow(i, { endDate: e.target.value || undefined })} className={inputCls} /></td>
                        <td className="px-3 py-1.5"><input aria-label={`Kategori baris ${i + 1}`} value={r.category} onChange={(e) => patchRow(i, { category: e.target.value })} className={inputCls} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={() => void apply()} disabled={applying || unique.length === 0}>
                {applying ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Menerapkan…</> : <><FileUp className="h-4 w-4" /> Terapkan {unique.length} agenda</>}
              </Button>
              {report && <p role="status" className="inline-flex items-center gap-1.5 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden /> {report}</p>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
