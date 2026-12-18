"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/lib/site";
import { listRows, saveRows } from "@/lib/services/settings-store";
import type { NavItem } from "@/types";

interface RowItem extends NavItem { parentKey: string }

const SEED: RowItem[] = (() => {
  const out: RowItem[] = [];
  let order = 0;
  const walk = (items: NavItem[], parentKey: string) => {
    for (const i of items) {
      const key = `seed-${out.length}`;
      out.push({ ...i, id: undefined, parentKey, order: order++ });
      if (i.children) walk(i.children, key);
    }
  };
  walk(NAV_ITEMS as NavItem[], "");
  return out;
})();

const _n = 1;

export default function Page() {
  const [items, setItems] = useState<RowItem[]>(SEED);
  const [existingIds, setExistingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listRows<Record<string, unknown>>("navigation_items", { column: "order_idx" }).then((rows) => {
      if (rows.length) {
        setExistingIds(rows.map((r) => String(r.id)));
        setItems(rows.map((r) => ({
          id: String(r.id),
          label: String(r.label ?? ""),
          href: String(r.href ?? "/"),
          enabled: r.enabled !== false,
          order: Number(r.order_idx ?? 0),
          target: r.target ? String(r.target) : undefined,
          parentKey: r.parent_id ? String(r.parent_id) : "",
        })));
      }
    }).finally(() => setLoading(false));
  }, []);

  const update = (idx: number, patch: Partial<RowItem>) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  const add = () => setItems((arr) => [...arr, { id: undefined, label: "Menu baru", href: "/", enabled: true, order: arr.length, parentKey: "" }]);
  const remove = (idx: number) => setItems((arr) => arr.filter((_, i) => i !== idx));

  const save = async () => {
    setBusy(true); setSaved(false); setError(null);
    try {
      const parents = items.filter((i) => !i.parentKey);
      const payload = items.map((i, idx) => {
        const out: Record<string, unknown> = { label: i.label, href: i.href || "/", order_idx: idx, enabled: i.enabled ?? true, target: i.target ?? null };
        if (i.id) out.id = i.id;
        // parent_id hanya untuk baris yang sudah ada di DB (seed tanpa id = level atas)
        if (i.parentKey && i.id) {
          const p = parents.find((x) => (x.id ?? x.label) === i.parentKey);
          out.parent_id = p?.id && /^[0-9a-f-]{36}$/i.test(p.id) ? p.id : null;
        } else out.parent_id = null;
        return out;
      });
      await saveRows("navigation_items", payload, existingIds);
      setSaved(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan."); }
    finally { setBusy(false); }
  };

  return (<><AdminPageHeader title="Menu navigasi" description="Kelola menu navigasi utama. Tersimpan ke Supabase (administrator penuh)." action={<Button size="sm" onClick={add}>+ Menu</Button>} />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <Card className="max-w-3xl border bg-white p-5">
      <div className="grid gap-2">
        {loading ? <p className="text-sm text-muted-foreground">Memuat…</p> : items.map((i, idx) => <div key={idx} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_auto_auto_auto] sm:items-center">
          <input value={i.label} onChange={(e) => update(idx, { label: e.target.value })} aria-label="Label menu" className="rounded border px-2 py-1.5 text-sm" />
          <input value={i.href} onChange={(e) => update(idx, { href: e.target.value })} aria-label="Tautan" className="rounded border px-2 py-1.5 text-sm" />
          <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={i.enabled ?? true} onChange={(e) => update(idx, { enabled: e.target.checked })} className="h-3.5 w-3.5 accent-royal" />Aktif</label>
          <span className="text-xs text-muted-foreground">Urutan {idx + 1}</span>
          <button type="button" onClick={() => remove(idx)} className="text-sm text-red-600 hover:underline">Hapus</button>
        </div>)}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Menu dengan anak (dropdown) dipertahankan dari struktur awal; menu baru ditambahkan sebagai menu utama.</p>
      <div className="mt-4 flex items-center gap-3"><Button onClick={save} disabled={busy || loading}>{busy ? "Menyimpan…" : "Simpan"}</Button>{saved && <span className="text-sm text-emerald-700">Tersimpan ke Supabase.</span>}</div>
    </Card></>);
}
