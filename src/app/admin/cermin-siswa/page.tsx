"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Cermin baca-saja data siswa dari SiKANDA (tabel portal_student_mirror).
 * Halaman ini sengaja tanpa tombol tambah/ubah/hapus: data hanya berubah
 * lewat POST /api/portal/sync-siswa. Siswa tidak mempunyai akses ke halaman ini.
 */
interface MirrorRow {
  sync_key: string;
  nisn: string | null;
  nis: string | null;
  full_name: string;
  class_name: string | null;
  status: string;
  graduation_year: string | null;
  mutations: unknown;
  achievements: unknown;
  source_updated_at: string;
  synced_at: string;
}

const countOf = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
const fmtDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
};

export default function Page() {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<MirrorRow[]>([]);
  const [loading, setLoading] = useState(configured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!configured) return;
    void (async () => {
      const sb = createClient();
      if (!sb) return;
      const { data, error } = await sb
        .from("portal_student_mirror")
        .select("sync_key, nisn, nis, full_name, class_name, status, graduation_year, mutations, achievements, source_updated_at, synced_at")
        .order("full_name", { ascending: true })
        .limit(500);
      if (error) {
        setLoadError(error.message.includes("portal_student_mirror")
          ? "Tabel portal_student_mirror belum ada. Jalankan migrasi 0031 di Supabase SQL Editor, lalu sinkronkan dari SiKANDA."
          : error.message);
      } else {
        setRows((data ?? []) as MirrorRow[]);
      }
    })().finally(() => setLoading(false));
  }, [configured]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) =>
      (!status || r.status === status) &&
      (!q || [r.full_name, r.nisn ?? "", r.nis ?? "", r.class_name ?? ""].some((x) => x.toLowerCase().includes(q)))
    );
  }, [rows, query, status]);

  return (
    <>
      <AdminPageHeader
        title="Cermin siswa (SiKANDA)"
        description="Cermin baca-saja dari SiKANDA, sumber kebenaran data siswa. Berubah hanya lewat sinkronisasi POST /api/portal/sync-siswa — tidak dapat diedit di halaman ini."
      />
      {!configured && (
        <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Simulasi.</strong> Supabase belum terkonfigurasi; belum ada data cermin yang dapat ditampilkan.
        </p>
      )}
      {loadError && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, NIS, NISN, atau kelas…"
          aria-label="Cari siswa pada cermin"
          className="min-w-[220px] flex-1 rounded-lg border bg-white px-3 py-2 text-sm"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status" className="rounded-lg border bg-white px-3 py-2 text-sm">
          <option value="">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="alumni">Alumni</option>
          <option value="nonaktif">Nonaktif</option>
        </select>
        <span className="text-sm text-muted-foreground">Menampilkan {visible.length} dari {rows.length} siswa</span>
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-white">
        {loading ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Memuat cermin siswa…</p>
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {rows.length === 0
              ? "Belum ada data pada cermin. Jalankan migrasi 0031 lalu lakukan sinkronisasi dari SiKANDA (tombol manual di halaman Data Siswa SiKANDA atau jadwal harian)."
              : "Tidak ada siswa yang cocok dengan pencarian/filter ini."}
          </p>
        ) : (
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-xs text-muted-foreground">
                <th className="px-4 py-3 font-semibold">Nama</th>
                <th className="px-4 py-3 font-semibold">NIS</th>
                <th className="px-4 py-3 font-semibold">NISN</th>
                <th className="px-4 py-3 font-semibold">Kelas</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Tahun lulus</th>
                <th className="px-4 py-3 font-semibold">Mutasi</th>
                <th className="px-4 py-3 font-semibold">Prestasi</th>
                <th className="px-4 py-3 font-semibold">Diperbarui (SiKANDA)</th>
                <th className="px-4 py-3 font-semibold">Diterima portal</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.sync_key} className="border-b last:border-0">
                  <td className="px-4 py-2.5 font-medium">{r.full_name}</td>
                  <td className="px-4 py-2.5">{r.nis ?? "—"}</td>
                  <td className="px-4 py-2.5">{r.nisn ?? "—"}</td>
                  <td className="px-4 py-2.5">{r.class_name ?? "—"}</td>
                  <td className="px-4 py-2.5">{r.status}</td>
                  <td className="px-4 py-2.5">{r.graduation_year ?? "—"}</td>
                  <td className="px-4 py-2.5">{countOf(r.mutations)}</td>
                  <td className="px-4 py-2.5">{countOf(r.achievements)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(r.source_updated_at)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(r.synced_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
