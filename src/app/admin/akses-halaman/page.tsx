"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, History, Loader2, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface AccessEntry {
  id: string;
  label: string;
  route: string;
  group: string;
  kind: string;
  visibility: "public" | "private";
  effective: "public" | "private";
  overridable?: boolean;
  indexable?: boolean;
  roles?: string[];
  notes?: string;
}
interface AttachmentEntry { id: string; label: string; bucket: string; pathPrefix: string; visibility: "public" | "private"; notes: string }
interface HistoryEntry {
  id: string; routeId: string; route: string; label: string;
  before: "public" | "private"; after: "public" | "private";
  at: string; actorLabel?: string; source: "manual" | "rollback"; restoredFromId?: string;
}
interface AccessResponse { simulated?: boolean; entries: AccessEntry[]; attachments: AttachmentEntry[]; history: HistoryEntry[]; error?: string }

const visLabel = (v: string) => (v === "private" ? "Privat (login wajib)" : "Publik");

function previewHref(route: string): string | null {
  if (route.includes("[")) {
    const base = route.split("/[")[0];
    return base || "/";
  }
  if (route.endsWith("/*")) return route.slice(0, -2) || "/";
  return route;
}

export default function Page() {
  const [data, setData] = useState<AccessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/page-access", { cache: "no-store" });
        const json = (await res.json().catch(() => ({}))) as AccessResponse;
        if (cancelled) return;
        if (!res.ok) throw new Error(json.error || "Gagal memuat pengaturan akses.");
        setData(json);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Gagal memuat pengaturan akses.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/admin/page-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, confirm: true }),
    });
    const json = (await res.json().catch(() => ({}))) as AccessResponse;
    if (!res.ok) throw new Error(json.error || "Perubahan ditolak server.");
    setData(json);
  };

  const changeEntry = async (entry: AccessEntry) => {
    const next = entry.effective === "private" ? "public" : "private";
    const consequence = next === "private"
      ? "Pengunjung tanpa login akan dialihkan ke halaman login untuk halaman ini. Menu lain tidak berubah."
      : "Halaman kembali dapat dibuka tanpa login sesuai status bawaan registry.";
    if (!window.confirm(`Ubah visibilitas "${entry.label}" (${entry.route}) menjadi ${visLabel(next)}?\n\n${consequence}`)) return;
    setBusyId(entry.id); setError(null); setSaved(null);
    try {
      await post({ action: "change", routeId: entry.id, visibility: next });
      setSaved(`"${entry.label}" kini ${visLabel(next)}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Perubahan gagal."); }
    finally { setBusyId(null); }
  };

  const restore = async (h: HistoryEntry) => {
    if (!window.confirm(`Pulihkan "${h.label}" ke status "${visLabel(h.before)}"?\n\nPerubahan ini dicatat sebagai rollback baru dan dapat dikembalikan lagi.`)) return;
    setBusyId(h.id); setError(null); setSaved(null);
    try {
      await post({ action: "restore", historyId: h.id });
      setSaved(`"${h.label}" dipulihkan ke ${visLabel(h.before)}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Rollback gagal."); }
    finally { setBusyId(null); }
  };

  const overridable = useMemo(() => (data?.entries ?? []).filter((e) => e.overridable), [data]);
  const privateDefaults = useMemo(() => (data?.entries ?? []).filter((e) => e.visibility === "private"), [data]);
  const entryPoints = useMemo(() => (data?.entries ?? []).filter((e) => e.visibility === "public" && !e.overridable), [data]);

  return (
    <>
      <AdminPageHeader
        title="Akses halaman publik & privat"
        description="Super Administrator dapat mengubah visibilitas halaman publik menjadi privat satu per satu tanpa mengubah kode. Halaman privat bawaan dan pintu login dilindungi agar tidak dapat dipublikasikan atau dikunci secara tidak sengaja."
      />
      {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {saved && <p role="status" className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{saved}</p>}
      {data?.simulated && (
        <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Mode simulasi.</strong> Daftar registry ditampilkan, tetapi perubahan tidak disimpan karena Supabase belum dikonfigurasi.
        </p>
      )}

      <Card className="mb-4 border bg-white p-4">
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden />
          <span>
            Perubahan bersifat <strong>satu halaman</strong> dan selalu meminta konfirmasi. Menyembunyikan menu bukan pengganti penegakan server:
            halaman privat tetap dilindungi middleware, RLS, API, dan kebijakan berkas. Super Administrator tetap dapat mempratinjau halaman yang dijadikan privat.
          </span>
        </p>
      </Card>

      {loading ? (
        <Card className="border bg-white p-6 text-sm text-muted-foreground">Memuat registry akses…</Card>
      ) : (
        <div className="grid gap-4">
          <Card className="border bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-bold text-navy-deep">Halaman publik yang dapat diatur</h2>
              <span className="text-xs text-muted-foreground">{overridable.length} halaman</span>
            </div>
            <div className="grid gap-2">
              {overridable.map((e) => {
                const href = previewHref(e.route);
                return (
                  <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy-deep">{e.label}</p>
                      <p className="truncate text-xs text-muted-foreground"><span className="font-mono">{e.route}</span> · {e.group} · bawaan: {visLabel(e.visibility)}{e.notes ? ` · ${e.notes}` : ""}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${e.effective === "private" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>{visLabel(e.effective)}</span>
                    {href && (
                      <Button asChild type="button" variant="outline" size="sm"><a href={href} target="_blank" rel="noopener noreferrer"><Eye className="h-3.5 w-3.5" aria-hidden /> Pratinjau</a></Button>
                    )}
                    <Button type="button" size="sm" variant={e.effective === "private" ? "outline" : "default"} disabled={busyId === e.id || data?.simulated} onClick={() => void changeEntry(e)}>
                      {busyId === e.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : e.effective === "private" ? <RotateCcw className="h-3.5 w-3.5" aria-hidden /> : <Lock className="h-3.5 w-3.5" aria-hidden />}
                      {e.effective === "private" ? "Kembalikan publik" : "Jadikan privat"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="border bg-white p-4">
            <h2 className="mb-1 font-bold text-navy-deep">Halaman privat bawaan (tidak dapat dipublikasikan dari panel)</h2>
            <p className="mb-3 text-sm text-muted-foreground">Penjagaan dilakukan di server melalui middleware, kategori/RLS, dan API. Peran ditentukan dari profil server, bukan pilihan di browser.</p>
            <div className="grid gap-2">
              {privateDefaults.map((e) => (
                <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy-deep">{e.label}</p>
                    <p className="truncate text-xs text-muted-foreground"><span className="font-mono">{e.route}</span> · {e.group} · peran bawaan: {(e.roles ?? []).join(", ") || "-"}{e.notes ? ` · ${e.notes}` : ""}</p>
                  </div>
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">{visLabel(e.effective)}</span>
                </div>
              ))}
              {entryPoints.map((e) => (
                <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy-deep">{e.label}</p>
                    <p className="truncate text-xs text-muted-foreground"><span className="font-mono">{e.route}</span> · pintu masuk/utilitas yang selalu dapat dijangkau sebelum login</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">{visLabel(e.effective)}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="border bg-white p-4">
            <h2 className="mb-1 font-bold text-navy-deep">Lampiran & dokumen (terpisah dari halaman induk)</h2>
            <p className="mb-3 text-sm text-muted-foreground">Status berkas tidak otomatis mengikuti halaman. Bucket yang masih publik tidak dapat diamankan hanya dengan toggle panel; migrasi signed-URL dicatat pada audit.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead><tr className="border-b text-xs text-muted-foreground"><th className="px-2 py-2 font-semibold">Kelas berkas</th><th className="px-2 py-2 font-semibold">Bucket / awalan</th><th className="px-2 py-2 font-semibold">Status</th><th className="px-2 py-2 font-semibold">Catatan penegakan</th></tr></thead>
                <tbody>
                  {(data?.attachments ?? []).map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="px-2 py-2 font-medium">{a.label}</td>
                      <td className="px-2 py-2 text-xs"><span className="font-mono">{a.bucket}</span><br /><span className="font-mono text-muted-foreground">{a.pathPrefix}</span></td>
                      <td className="px-2 py-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${a.visibility === "private" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-900"}`}>{visLabel(a.visibility)}</span></td>
                      <td className="px-2 py-2 text-xs text-muted-foreground">{a.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="border bg-white p-4">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-navy-deep"><History className="h-4 w-4" aria-hidden /> Riwayat perubahan</h2>
            {(data?.history ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada perubahan visibilitas yang tercatat.</p>
            ) : (
              <div className="grid gap-2">
                {(data?.history ?? []).map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy-deep">{h.label}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{h.route}</span> · {visLabel(h.before)} → {visLabel(h.after)} · {h.source === "rollback" ? "rollback" : "manual"} · {h.at ? new Date(h.at).toLocaleString("id-ID") : "-"} · oleh {h.actorLabel || "Super Administrator"}
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" disabled={busyId === h.id || data?.simulated} onClick={() => void restore(h)}>
                      {busyId === h.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden />} Pulihkan sebelumnya
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
