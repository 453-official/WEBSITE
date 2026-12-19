"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/school/common";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { MOCK_NEWS } from "@/lib/data/news";
import { NEWS_COLUMNS, isUuid, rowToNews, type NewsRow } from "@/lib/data/news-db";
import type { ContentStatus, NewsArticle } from "@/types";

export function NewsTable() {
  const configured = isSupabaseConfigured();
  const [items, setItems] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    const sb = createClient();
    if (!sb) {
      setItems([...MOCK_NEWS].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)));
      setLoading(false);
      return;
    }
    const { data, error: err } = await sb
      .from("news")
      .select(NEWS_COLUMNS)
      .order("updated_at", { ascending: false });
    if (err) setError(err.message);
    else setItems(((data ?? []) as unknown as NewsRow[]).map(rowToNews));
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((n) => [n.title, n.category, n.author, n.slug].some((v) => v.toLowerCase().includes(q)));
  }, [items, query]);

  const setStatus = async (id: string, status: ContentStatus) => {
    setBusy(id);
    setError(null);
    const sb = createClient();
    if (sb && isUuid(id)) {
      const { error: err } = await sb.from("news").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
      if (err) setError(err.message);
    }
    setItems((list) => list.map((n) => (n.id === id ? { ...n, status } : n)));
    setBusy(null);
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus berita ini?")) return;
    setBusy(id);
    setError(null);
    const sb = createClient();
    if (sb && isUuid(id)) {
      const { error: err } = await sb.from("news").delete().eq("id", id);
      if (err) { setError(err.message); setBusy(null); return; }
    }
    setItems((list) => list.filter((n) => n.id !== id));
    setBusy(null);
  };

  return (
    <div>
      {configured ? (
        <p className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Terhubung Supabase.</strong> Berita yang diterbitkan tampil di halaman publik <Link href="/berita" className="underline">/berita</Link>.</p>
      ) : (
        <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi.</strong> Supabase belum terkonfigurasi; data hanya contoh.</p>
      )}
      {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari berita…" aria-label="Cari berita" className="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm" />
        </div>
        <Button asChild size="sm"><Link href="/admin/berita/baru"><Plus className="h-4 w-4" /> Berita baru</Link></Button>
      </div>

      <div className="hidden overflow-x-auto rounded-xl border bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-cream">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-navy-deep">Judul</th>
              <th className="px-4 py-3 text-left font-semibold text-navy-deep">Kategori</th>
              <th className="px-4 py-3 text-left font-semibold text-navy-deep">Penulis</th>
              <th className="px-4 py-3 text-left font-semibold text-navy-deep">Status</th>
              <th className="px-4 py-3 text-right font-semibold text-navy-deep">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Belum ada berita.</td></tr>
            ) : filtered.map((n) => (
              <tr key={n.id} className="border-t">
                <td className="px-4 py-3"><Link href={`/admin/berita/${n.id}`} className="font-medium text-navy-deep hover:text-royal">{n.title}</Link><span className="block text-xs text-muted-foreground">/{n.slug}</span></td>
                <td className="px-4 py-3">{n.category}</td>
                <td className="px-4 py-3">{n.author}</td>
                <td className="px-4 py-3"><div className="flex items-center gap-2"><StatusBadge status={n.status} /><select aria-label="Ubah status" disabled={busy === n.id} value={n.status} onChange={(e) => setStatus(n.id, e.target.value as ContentStatus)} className="rounded-md border bg-white px-1.5 py-1 text-xs"><option value="draft">Draft</option><option value="published">Terbit</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option></select></div></td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><Button asChild variant="ghost" size="icon" aria-label="Edit"><Link href={`/admin/berita/${n.id}`}><Pencil className="h-4 w-4" /></Link></Button><Button variant="ghost" size="icon" aria-label="Hapus" className="text-red-600 hover:text-red-700" disabled={busy === n.id} onClick={() => remove(n.id)}><Trash2 className="h-4 w-4" /></Button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {loading ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Memuat…</div> : filtered.length === 0 ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Belum ada berita.</div> : filtered.map((n) => (
          <div key={n.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-2"><Link href={`/admin/berita/${n.id}`} className="font-semibold text-navy-deep">{n.title}</Link><StatusBadge status={n.status} /></div>
            <p className="mt-1 text-xs text-muted-foreground">{n.category} · {n.author}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Button asChild variant="outline" size="sm"><Link href={`/admin/berita/${n.id}`}>Edit</Link></Button>
              <Button variant="outline" size="sm" className="text-red-600" disabled={busy === n.id} onClick={() => remove(n.id)}>Hapus</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
