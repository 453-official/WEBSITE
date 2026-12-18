"use client";

import { useEffect, useMemo, useState } from "react";
import { Archive, Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { createMockCollection, uid } from "@/lib/services/mock-store";
import { StatusBadge } from "@/components/school/common";
import type { ContentStatus } from "@/types";

export function AdminPageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1 h-11 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-royal via-cyan-soft to-orange-soft" />
        <div>
          <h1 className="text-2xl font-extrabold text-navy-deep">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "date" | "checkbox" | "url";
  options?: string[];
  /** Opsi dinamis berdasarkan nilai form lain (mis. sub-kategori mengikuti kategori utama). */
  optionsFor?: (form: Record<string, unknown>) => string[];
  /** Bila field ini berubah, field lain yang bergantung padanya direset ke opsi pertama. */
  dependsOn?: string;
  required?: boolean;
  placeholder?: string;
}

/**
 * Penyimpanan nyata (Supabase). Bila ada, AdminCrud memakai ini dan mengabaikan
 * `storageKey`/`seed` (yang hanya dipakai mode simulasi tanpa Supabase).
 */
export interface CrudAdapter<T extends { id: string }> {
  list: () => Promise<T[]>;
  save: (item: T) => Promise<T>;
  remove: (id: string) => Promise<void>;
  setStatus?: (id: string, status: ContentStatus) => Promise<void>;
  /** Label sumber data untuk indikator di UI. */
  label?: string;
}

export interface CrudConfig<T extends { id: string }> {
  storageKey: string;
  seed: T[];
  fields: FieldDef[];
  titleField: keyof T & string;
  searchKeys?: (keyof T & string)[];
  columns?: { key: keyof T & string; label: string; render?: (v: unknown, row: T) => React.ReactNode }[];
  addLabel?: string;
  newItem?: () => T;
  hasStatus?: boolean;
  adapter?: CrudAdapter<T>;
}

export function AdminCrud<T extends { id: string } & Record<string, unknown>>({ config }: { config: CrudConfig<T> }) {
  const adapter = config.adapter;
  const [collection] = useState(() => createMockCollection<T>(config.storageKey, config.seed));
  const [items, setItems] = useState<T[]>(() => (adapter ? [] : collection.list()));
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<T | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(!!adapter);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const PAGE = 8;

  useEffect(() => {
    if (!adapter) return;
    let alive = true;
    (async () => {
      try {
        const list = await adapter.list();
        if (alive) setItems(list);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Gagal memuat data.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [adapter]);

  const refresh = async () => {
    if (adapter) {
      setItems(await adapter.list());
    } else {
      setItems(collection.list());
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const keys = config.searchKeys ?? [config.titleField];
    return items.filter((it) => keys.some((k) => String(it[k] ?? "").toLowerCase().includes(q)));
  }, [items, query, config]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const pageItems = filtered.slice((Math.min(page, totalPages) - 1) * PAGE, Math.min(page, totalPages) * PAGE);

  const openNew = () => {
    setEditing(config.newItem ? config.newItem() : ({ id: adapter ? "" : uid("item") } as unknown as T));
    setDialogOpen(true);
  };
  const openEdit = (it: T) => { setEditing({ ...it }); setDialogOpen(true); };

  const save = async (item: T) => {
    setError(null);
    try {
      if (adapter) {
        setBusy(true);
        await adapter.save(item);
      } else if (items.some((i) => i.id === item.id)) {
        collection.update(item.id, item);
      } else {
        collection.add(item);
      }
      await refresh();
      setDialogOpen(false);
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan data.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus data ini?")) return;
    setError(null);
    try {
      if (adapter) {
        setBusy(true);
        await adapter.remove(id);
      } else {
        collection.remove(id);
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus data.");
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (it: T) => {
    setError(null);
    try {
      if (adapter) {
        setBusy(true);
        await adapter.save({
          ...it,
          id: "",
          [config.titleField]: `${String(it[config.titleField] ?? "")} (salinan)`,
        } as unknown as T);
      } else {
        collection.add({ ...it, id: uid("item") });
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menduplikasi data.");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id: string, status: ContentStatus) => {
    setError(null);
    try {
      if (adapter) {
        setBusy(true);
        if (adapter.setStatus) await adapter.setStatus(id, status);
        else await adapter.save({ ...(items.find((i) => i.id === id) as T), status } as unknown as T);
      } else {
        collection.update(id, { status } as unknown as Partial<T>);
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status.");
    } finally {
      setBusy(false);
    }
  };

  const columns = config.columns ?? [{ key: config.titleField, label: "Nama" }];

  return (
    <div>
      {adapter ? (
        <p className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Terhubung Supabase.</strong> {adapter.label ?? "Perubahan langsung tersimpan ke database dan tampil di situs setelah diterbitkan."}</p>
      ) : (
        <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi.</strong> Supabase belum terkonfigurasi; data hanya contoh di perangkat ini.</p>
      )}
      {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {busy && <p className="mb-3 text-sm text-muted-foreground">Menyimpan…</p>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Cari…" aria-label="Cari konten" className="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm" />
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={openNew}><Plus className="h-4 w-4" /> {config.addLabel ?? "Tambah"}</Button>
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-cream">
            <tr>{columns.map((c) => <th key={c.key as string} className="px-4 py-3 text-left font-semibold text-navy-deep">{c.label}</th>)}<th className="px-4 py-3 text-left font-semibold text-navy-deep">Status</th><th className="px-4 py-3 text-right font-semibold text-navy-deep">Aksi</th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={columns.length + 2} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr> : pageItems.length === 0 ? <tr><td colSpan={columns.length + 2} className="px-4 py-8 text-center text-muted-foreground">Belum ada data.</td></tr> : pageItems.map((it) => (
              <tr key={it.id} className="border-t">
                {columns.map((c) => <td key={c.key as string} className="px-4 py-3">{c.render ? c.render(it[c.key], it) : <span className="line-clamp-1">{String(it[c.key] ?? "")}</span>}</td>)}
                <td className="px-4 py-3">{(it.status as ContentStatus) ? <StatusBadge status={(it.status as ContentStatus) ?? "published"} /> : <Badge variant="outline">Aktif</Badge>}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><RowActions it={it} hasStatus={!!it.status} onEdit={() => openEdit(it)} onDuplicate={() => duplicate(it)} onRemove={() => remove(it.id)} onSetStatus={(s) => setStatus(it.id, s)} /></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="grid gap-3 md:hidden">
        {loading ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Memuat…</div> : pageItems.length === 0 ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Belum ada data.</div> : pageItems.map((it) => (
          <div key={it.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-2"><p className="font-semibold text-navy-deep">{String(it[config.titleField] ?? "")}</p>{(it.status as ContentStatus) ? <StatusBadge status={(it.status as ContentStatus) ?? "published"} /> : null}</div>
            <div className="mt-3 flex flex-wrap gap-1.5"><RowActions it={it} hasStatus={!!it.status} onEdit={() => openEdit(it)} onDuplicate={() => duplicate(it)} onRemove={() => remove(it.id)} onSetStatus={(s) => setStatus(it.id, s)} /></div>
          </div>
        ))}
      </div>

      {totalPages > 1 && <div className="mt-4 flex items-center justify-center gap-2 text-sm"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</Button><span className="text-muted-foreground">{Math.min(page, totalPages)}/{totalPages}</span><Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Berikutnya</Button></div>}

      {/* Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogTitle>{editing && items.some((i) => i.id === editing.id) ? "Edit" : "Tambah"} {config.addLabel ?? "konten"}</DialogTitle>
          {editing && <CrudForm item={editing} fields={config.fields} onSave={save} onCancel={() => setDialogOpen(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RowActions<T extends { id: string }>({ it, hasStatus, onEdit, onDuplicate, onRemove, onSetStatus }: { it: T; hasStatus: boolean; onEdit: () => void; onDuplicate: () => void; onRemove: () => void; onSetStatus: (s: ContentStatus) => void }) {
  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Edit" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
      <Button variant="ghost" size="icon" aria-label="Duplikasi" onClick={onDuplicate}><Copy className="h-4 w-4" /></Button>
      {hasStatus && (
        <select aria-label="Ubah status" value={(it as { status?: string }).status ?? "published"} onChange={(e) => onSetStatus(e.target.value as ContentStatus)} className="rounded-md border bg-white px-1.5 py-1 text-xs">
          <option value="draft">Draft</option><option value="published">Terbit</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option>
        </select>
      )}
      {hasStatus && <Button variant="ghost" size="icon" aria-label="Arsipkan" onClick={() => onSetStatus("archived")}><Archive className="h-4 w-4" /></Button>}
      <Button variant="ghost" size="icon" aria-label="Hapus" className="text-red-600 hover:text-red-700" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
    </>
  );
}

function CrudForm<T extends { id: string } & Record<string, unknown>>({ item, fields, onSave, onCancel }: { item: T; fields: FieldDef[]; onSave: (t: T) => void; onCancel: () => void }) {
  const [form, setForm] = useState<T>(item);
  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="grid gap-4">
      {fields.map((f) => (
        <label key={f.key} className="grid gap-1.5 text-sm">
          <span className="font-medium text-navy-deep">{f.label}{f.required && " *"}</span>
          {f.type === "textarea" ? <textarea value={String(form[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} rows={3} className="rounded-lg border bg-white px-3 py-2" placeholder={f.placeholder} required={f.required} />
            : f.type === "select" ? (() => { const opts = f.optionsFor ? f.optionsFor(form as Record<string, unknown>) : (f.options ?? []); return <select value={String(form[f.key] ?? "")} onChange={(e) => { const v = e.target.value; setForm((prev) => { const next = { ...prev, [f.key]: v } as T; const rec = next as unknown as Record<string, unknown>; for (const dep of fields) { if (dep.dependsOn === f.key) { const depOpts = dep.optionsFor ? dep.optionsFor(rec) : (dep.options ?? []); rec[dep.key] = depOpts[0] ?? ""; } } return next; }); }} className="rounded-lg border bg-white px-3 py-2" required={f.required}>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>; })()
            : f.type === "checkbox" ? <input type="checkbox" checked={!!form[f.key]} onChange={(e) => set(f.key, e.target.checked)} className="h-4 w-4 accent-royal" />
            : <input type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "url" ? "url" : "text"} value={String(form[f.key] ?? "")} onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)} className="rounded-lg border bg-white px-3 py-2" placeholder={f.placeholder} required={f.required} />}
        </label>
      ))}
      {/* status */}
      <label className="grid gap-1.5 text-sm"><span className="font-medium text-navy-deep">Status</span>
        <select value={String(form.status ?? "draft")} onChange={(e) => set("status", e.target.value)} className="rounded-lg border bg-white px-3 py-2">
          <option value="draft">Draft (simpan sebagai draft)</option><option value="published">Terbit (publikasikan)</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option>
        </select>
      </label>
      {form.status === "scheduled" && <label className="grid gap-1.5 text-sm"><span className="font-medium">Tanggal jadwal</span><input type="datetime-local" value={String(form.scheduledAt ?? "")} onChange={(e) => set("scheduledAt", e.target.value)} className="rounded-lg border bg-white px-3 py-2" /></label>}
      <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={onCancel}>Batal</Button><Button type="submit">Simpan</Button></div>
    </form>
  );
}
