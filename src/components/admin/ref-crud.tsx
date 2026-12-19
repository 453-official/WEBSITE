"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface RefField {
  key: string;
  label: string;
  type?: "text" | "date" | "number" | "checkbox" | "select";
  options?: { value: string; label: string }[];
  placeholder?: string;
}

interface Props {
  table: string;
  title: string;
  description: string;
  fields: RefField[];
  orderBy?: string;
  searchKeys: string[];
  defaults?: Record<string, unknown>;
  /** Bila=true pada field checkbox ini, baris lain dinonaktifkan dulu (mis. tahun ajaran aktif). */
  uniqueActiveKey?: string;
  /** Sembunyikan header halaman (saat dipakai dalam halaman yang sudah punya header). */
  hideHeader?: boolean;
}

type Row = Record<string, unknown> & { id: string };
type Form = Record<string, string | boolean>;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

export function RefCrud({ table, title, description, fields, orderBy, searchKeys, defaults = {}, uniqueActiveKey, hideHeader }: Props) {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const emptyForm = (): Form => {
    const f: Form = {};
    for (const field of fields) {
      if (field.type === "checkbox") f[field.key] = Boolean(defaults[field.key] ?? false);
      else f[field.key] = str(defaults[field.key] ?? "");
    }
    return f;
  };
  const [form, setForm] = useState<Form>(emptyForm);

  const refresh = useCallback(async () => {
    const sb = createClient();
    if (!sb) return;
    let q = sb.from(table).select("*");
    if (orderBy) q = q.order(orderBy, { ascending: true });
    const { data, error: err } = await q;
    if (err) setError(err.message);
    else setRows((data ?? []) as Row[]);
  }, [table, orderBy]);

  useEffect(() => {
    if (!configured) return;
    let active = true;
    (async () => {
      await refresh();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
    // refresh membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [configured, refresh]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => searchKeys.some((k) => str(r[k]).toLowerCase().includes(needle)));
  }, [rows, search, searchKeys]);

  const displayValue = (row: Row, field: RefField): string => {
    const v = row[field.key];
    if (field.type === "checkbox") return v ? "Ya" : "Tidak";
    if (field.type === "select" && field.options) {
      const opt = field.options.find((o) => o.value === str(v));
      return opt ? opt.label : str(v) || "-";
    }
    if (field.type === "date") return str(v).slice(0, 10) || "-";
    return str(v) || "-";
  };

  const startEdit = (row: Row) => {
    const f: Form = {};
    for (const field of fields) {
      if (field.type === "checkbox") f[field.key] = row[field.key] === true;
      else if (field.type === "date") f[field.key] = str(row[field.key]).slice(0, 10);
      else f[field.key] = str(row[field.key] ?? "");
    }
    setForm(f);
    setEditingId(row.id);
    setSaved(false);
    setError(null);
  };

  const reset = () => { setForm(emptyForm()); setEditingId(null); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setSaved(false); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const payload: Record<string, unknown> = {};
      for (const field of fields) {
        const v = form[field.key];
        if (field.type === "checkbox") payload[field.key] = Boolean(v);
        else if (field.type === "number") payload[field.key] = str(v).trim() === "" ? null : Number(v);
        else payload[field.key] = str(v).trim() === "" ? null : str(v);
      }
      // Penjaga umum rentang tanggal: tanggal selesai tidak boleh mendahului tanggal mulai.
      const startVal = typeof payload.date === "string" ? payload.date : "";
      const endVal = typeof payload.endDate === "string" ? payload.endDate : "";
      if (startVal && endVal && endVal < startVal) {
        throw new Error("Tanggal selesai tidak boleh sebelum tanggal mulai. Periksa kembali tanggal kegiatan.");
      }
      if (uniqueActiveKey && payload[uniqueActiveKey] === true) {
        const off = await sb.from(table).update({ [uniqueActiveKey]: false }).eq(uniqueActiveKey, true);
        if (off.error) throw new Error(off.error.message);
      }
      let err;
      if (editingId) {
        ({ error: err } = await sb.from(table).update(payload).eq("id", editingId));
      } else {
        ({ error: err } = await sb.from(table).insert(payload));
      }
      if (err) throw new Error(err.message);
      setSaved(true);
      reset();
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan."); }
    finally { setBusy(false); }
  };

  const remove = async (row: Row) => {
    if (!confirm(`Hapus "${str(row[searchKeys[0]] ?? row.id)}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from(table).delete().eq("id", row.id);
      if (err) throw new Error(err.message);
      if (editingId === row.id) reset();
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menghapus."); }
  };

  return (<>
    {!hideHeader && <AdminPageHeader title={title} description={description} />}
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!configured && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Supabase belum terkonfigurasi; data asli tidak dapat dimuat atau disimpan.</p>}

    <Card className="mb-5 border bg-white p-5">
      <h2 className="mb-3 font-bold text-navy-deep">{editingId ? "Ubah data" : "Tambah data"}</h2>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
        {fields.map((field) => field.type === "checkbox" ? (
          <label key={field.key} className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={Boolean(form[field.key])} onChange={(e) => setForm({ ...form, [field.key]: e.target.checked })} className="h-4 w-4 accent-royal" disabled={!configured} />
            {field.label}
          </label>
        ) : (
          <label key={field.key} className="grid gap-1 text-sm">
            <span className="font-medium">{field.label}</span>
            {field.type === "select" ? (
              <select value={str(form[field.key] ?? "")} onChange={(e) => setForm({ ...form, [field.key]: e.target.value })} className="rounded-lg border px-3 py-2" disabled={!configured}>
                <option value="">— Pilih —</option>
                {(field.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"} value={str(form[field.key] ?? "")} onChange={(e) => setForm({ ...form, [field.key]: e.target.value })} placeholder={field.placeholder} className="rounded-lg border px-3 py-2" disabled={!configured} />
            )}
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={busy || !configured}>{busy ? "Menyimpan…" : editingId ? "Simpan perubahan" : "Tambah"}</Button>
          {editingId && <Button type="button" variant="outline" onClick={reset} disabled={busy}>Batal edit</Button>}
          {saved && <span className="text-sm text-emerald-700">Tersimpan ke Supabase.</span>}
        </div>
      </form>
    </Card>

    <Card className="border bg-white p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="font-bold text-navy-deep">Daftar ({filtered.length})</h2>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari…" aria-label="Cari" className="ml-auto w-52 rounded-lg border px-3 py-1.5 text-sm" />
      </div>
      {loading ? <p className="text-sm text-muted-foreground">Memuat…</p>
        : filtered.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada data.</p>
        : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                {fields.map((f) => <th key={f.key} scope="col" className="px-2 py-2 font-semibold">{f.label}</th>)}
                <th scope="col" className="px-2 py-2 font-semibold">Aksi</th>
              </tr></thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    {fields.map((f) => <td key={f.key} className="px-2 py-2">{displayValue(row, f)}</td>)}
                    <td className="whitespace-nowrap px-2 py-2">
                      <Button variant="outline" size="sm" onClick={() => startEdit(row)} className="mr-1">Ubah</Button>
                      <Button variant="ghost" size="sm" className="text-red-600" onClick={() => remove(row)}>Hapus</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </Card>
  </>);
}
