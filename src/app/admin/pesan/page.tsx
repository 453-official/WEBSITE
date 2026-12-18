"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface MessageRow { id: string; name: string; email: string; phone: string | null; subject: string; message: string; handled: boolean; created_at: string | null }

export default function Page() {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(configured);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    const sb = createClient();
    if (!sb) return;
    const { data, error: err } = await sb.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (err) setError(err.message);
    else setRows((data ?? []) as MessageRow[]);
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

  const patch = async (row: MessageRow, p: Partial<MessageRow>) => {
    setBusyId(row.id); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from("contact_messages").update(p).eq("id", row.id);
      if (err) throw new Error(err.message);
      setRows((arr) => arr.map((r) => (r.id === row.id ? { ...r, ...p } : r)));
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyimpan."); }
    finally { setBusyId(null); }
  };

  const remove = async (row: MessageRow) => {
    if (!confirm(`Hapus pesan dari ${row.name}?`)) return;
    setBusyId(row.id); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from("contact_messages").delete().eq("id", row.id);
      if (err) throw new Error(err.message);
      setRows((arr) => arr.filter((r) => r.id !== row.id));
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menghapus."); }
    finally { setBusyId(null); }
  };

  const unhandled = rows.filter((r) => !r.handled).length;

  return (<><AdminPageHeader title="Pesan kontak" description="Kotak masuk pesan dari formulir kontak situs. Hanya dapat dibaca admin; publik tidak dapat melihat pesan orang lain." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!configured && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Supabase belum terkonfigurasi; pesan asli tidak dapat dimuat.</p>}
    {configured && <p className="mb-3 text-sm text-muted-foreground">{loading ? "Memuat…" : `${rows.length} pesan · ${unhandled} belum ditangani`}</p>}
    <div className="grid gap-3">
      {loading ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Memuat…</Card>
        : rows.length === 0 ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Belum ada pesan masuk.</Card>
        : rows.map((r) => (
          <Card key={r.id} className={`border bg-white p-4 ${r.handled ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-navy-deep">{r.subject} {!r.handled && <span className="ml-1 rounded-full bg-orange-soft px-2 py-0.5 text-[10px] font-bold text-navy-deep">BELUM DITANGANI</span>}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.name} · {r.email}{r.phone ? ` · ${r.phone}` : ""}{r.created_at ? ` · ${new Date(r.created_at).toLocaleString("id-ID")}` : ""}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{r.message}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={r.handled} onChange={(e) => patch(r, { handled: e.target.checked })} disabled={busyId === r.id} className="h-3.5 w-3.5 accent-royal" />Sudah ditangani</label>
              <a href={`mailto:${r.email}`} className="text-xs font-semibold text-royal hover:underline">Balas via email</a>
              <Button variant="ghost" size="sm" className="ml-auto text-red-600" onClick={() => remove(r)} disabled={busyId === r.id}>Hapus</Button>
            </div>
          </Card>
        ))}
    </div></>);
}
