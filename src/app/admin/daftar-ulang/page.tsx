"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface SubmissionRow {
  id: string; full_name: string; nisn: string | null; current_class: string | null; gender: string | null;
  birth_place: string | null; birth_date: string | null; address: string | null;
  parent_name: string | null; parent_phone: string | null; academic_year: string | null;
  documents: unknown; status: string | null; created_at: string | null;
}

const STATUSES = ["menunggu", "diverifikasi", "diterima", "ditolak"];

export default function Page() {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(configured);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const refresh = async () => {
    const sb = createClient();
    if (!sb) return;
    const { data, error: err } = await sb.from("daftar_ulang_submissions").select("*").order("created_at", { ascending: false });
    if (err) setError(err.message);
    else setRows((data ?? []) as SubmissionRow[]);
  };

  useEffect(() => {
    if (!configured) return;
    let active = true;
    (async () => {
      await refresh();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
    // refresh membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [configured]);

  const setStatus = async (row: SubmissionRow, status: string) => {
    setBusyId(row.id); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from("daftar_ulang_submissions").update({ status }).eq("id", row.id);
      if (err) throw new Error(err.message);
      setRows((arr) => arr.map((r) => (r.id === row.id ? { ...r, status } : r)));
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyimpan status."); }
    finally { setBusyId(null); }
  };

  const remove = async (row: SubmissionRow) => {
    if (!confirm(`Hapus daftar ulang ${row.full_name}?`)) return;
    setBusyId(row.id); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from("daftar_ulang_submissions").delete().eq("id", row.id);
      if (err) throw new Error(err.message);
      setRows((arr) => arr.filter((r) => r.id !== row.id));
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menghapus."); }
    finally { setBusyId(null); }
  };

  const docsOf = (d: unknown): { label: string; url?: string; path?: string }[] =>
    Array.isArray(d)
      ? d.map((x) => {
          if (x && typeof x === "object") {
            const o = x as Record<string, unknown>;
            return { label: String(o.name ?? "Berkas"), url: typeof o.url === "string" && o.url ? o.url : undefined, path: typeof o.path === "string" ? o.path : undefined };
          }
          return { label: String(x) };
        })
      : [];

  // Berkas baru tersimpan di bucket privat `documents`: buat signed URL berumur 1 jam.
  // Berkas lama (bucket publik) tetap memakai URL tersimpan sebagai fallback.
  useEffect(() => {
    if (!configured) return;
    const paths = Array.from(new Set(rows.flatMap((r) => docsOf(r.documents)).filter((d) => d.path && !d.url).map((d) => d.path as string)));
    if (!paths.length) return;
    let cancelled = false;
    (async () => {
      const sb = createClient();
      if (!sb) return;
      const entries: [string, string][] = [];
      for (const p of paths) {
        const { data } = await sb.storage.from("documents").createSignedUrl(p, 3600);
        if (data?.signedUrl) entries.push([p, data.signedUrl]);
      }
      if (!cancelled && entries.length) setSignedUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    })();
    return () => { cancelled = true; };
  }, [rows, configured]);

  return (<><AdminPageHeader title="Daftar Ulang Siswa Aktif" description="Data formulir daftar ulang siswa aktif dari situs. Hanya administrator yang dapat melihat dan mengubah statusnya." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!configured && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Supabase belum terkonfigurasi; data daftar ulang asli tidak dapat dimuat.</p>}
    {configured && <p className="mb-3 text-sm text-muted-foreground">{loading ? "Memuat…" : `${rows.length} pengisian daftar ulang · ${rows.filter((r) => (r.status ?? "menunggu") === "menunggu").length} menunggu verifikasi`}</p>}
    <div className="grid gap-3">
      {loading ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Memuat…</Card>
        : rows.length === 0 ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Belum ada daftar ulang masuk.</Card>
        : rows.map((r) => (
          <Card key={r.id} className="border bg-white p-4">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-navy-deep">{r.full_name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Kelas {r.current_class ?? "-"}{r.academic_year ? ` · TP ${r.academic_year}` : ""}{r.nisn ? ` · NIS/NISN ${r.nisn}` : ""}{r.gender ? ` · ${r.gender}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Orang tua/wali: {r.parent_name ?? "-"} ({r.parent_phone ?? "-"}){r.created_at ? ` · masuk ${new Date(r.created_at).toLocaleString("id-ID")}` : ""}</p>
                {r.address && <p className="mt-1 text-sm text-muted-foreground">Alamat: {r.address}</p>}
                {docsOf(r.documents).length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Berkas:{" "}
                    {docsOf(r.documents).map((d, i) => (
                      <span key={i}>
                        {i > 0 && ", "}
                        {(d.path ? signedUrls[d.path] : undefined) ?? d.url ? <a className="font-semibold text-royal underline" href={(d.path ? signedUrls[d.path] : undefined) ?? d.url} target="_blank" rel="noopener noreferrer">{d.label}</a> : d.label}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <label className="grid gap-1 text-xs"><span className="font-medium">Status</span>
                <select value={r.status ?? "menunggu"} onChange={(e) => setStatus(r, e.target.value)} disabled={busyId === r.id} className="rounded-lg border px-2 py-1.5 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex justify-end"><Button variant="ghost" size="sm" className="text-red-600" onClick={() => remove(r)} disabled={busyId === r.id}>Hapus</Button></div>
          </Card>
        ))}
    </div></>);
}
