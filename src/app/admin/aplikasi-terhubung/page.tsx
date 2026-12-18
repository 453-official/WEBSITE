"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { getJsonSetting, saveJsonSetting } from "@/lib/services/settings-store";
import { Power } from "lucide-react";

interface AppRow { id: string; name: string | null; kind: string | null; status: string | null; config: { client_id?: string; url?: string; description?: string; redirect_uris?: string[] } | null }
interface FormState { name: string; kind: string; status: string; url: string; description: string; redirectUris: string }

const EMPTY: FormState = { name: "", kind: "web", status: "segera", url: "", description: "", redirectUris: "" };

export default function Page() {
  const [rows, setRows] = useState<AppRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [ssoEnabled, setSsoEnabled] = useState<boolean | null>(null);
  const [ssoBusy, setSsoBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    if (!sb) { setLoading(false); return; }
    const { data, error: err } = await sb.from("connected_apps").select("id,name,kind,status,config").order("name", { ascending: true });
    if (err) setError(err.message);
    else setRows(((data ?? []) as unknown) as AppRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [load]);

  useEffect(() => {
    getJsonSetting<{ ssoEnabled?: boolean }>("site_settings")
      .then(({ data }) => setSsoEnabled(data.ssoEnabled !== false))
      .catch(() => setSsoEnabled(true));
  }, []);

  const toggleSso = async () => {
    if (ssoEnabled === null) return;
    const next = !ssoEnabled;
    if (!next && !window.confirm("Nonaktifkan Login SSO? Pengguna tidak dapat lagi masuk ke aplikasi eksternal melalui Portal SSO sampai diaktifkan kembali.")) return;
    setSsoBusy(true); setError(null); setMessage(null);
    try {
      const { id, data } = await getJsonSetting<Record<string, unknown>>("site_settings");
      await saveJsonSetting("site_settings", { ...data, ssoEnabled: next }, { id });
      setSsoEnabled(next);
      setMessage(next ? "Login SSO diaktifkan. Pengguna dapat masuk ke aplikasi terhubung melalui Portal SSO." : "Login SSO dinonaktifkan. Endpoint authorize/token menolak permintaan baru; tombol SSO di halaman login dinonaktifkan.");
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal mengubah sakelar SSO."); }
    finally { setSsoBusy(false); }
  };

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const redirectUris = form.redirectUris.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      const baseConfig = {
        url: form.url.trim() || undefined,
        description: form.description.trim() || undefined,
        redirect_uris: redirectUris.length ? redirectUris : undefined,
      };
      if (editingId) {
        const existing = rows.find((r) => r.id === editingId);
        const { error: err } = await sb.from("connected_apps").update({
          name: form.name.trim(), kind: form.kind, status: form.status,
          config: { ...(existing?.config ?? {}), ...baseConfig, client_id: existing?.config?.client_id ?? existingIdFallback(existing) },
        }).eq("id", editingId);
        if (err) throw new Error(err.message);
        setMessage("Aplikasi terhubung diperbarui.");
      } else {
        const clientId = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : `app-${Date.now()}`;
        const { error: err } = await sb.from("connected_apps").insert({
          name: form.name.trim(), kind: form.kind, status: form.status,
          config: { ...baseConfig, client_id: clientId },
        });
        if (err) throw new Error(err.message);
        setMessage("Aplikasi terhubung ditambahkan. Client ID teregistrasi otomatis dan tampil pada daftar.");
      }
      setForm(EMPTY); setEditingId(null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan aplikasi."); }
    finally { setBusy(false); }
  };

  const edit = (row: AppRow) => {
    setEditingId(row.id); setError(null); setMessage(null);
    setForm({
      name: row.name ?? "", kind: row.kind ?? "web", status: row.status ?? "segera",
      url: String(row.config?.url ?? ""), description: String(row.config?.description ?? ""),
      redirectUris: (row.config?.redirect_uris ?? []).join("\n"),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (row: AppRow) => {
    if (!window.confirm(`Hapus aplikasi “${row.name ?? "-"}” dari Portal SSO? Aplikasi tidak lagi dapat meminta SSO.`)) return;
    const sb = createClient();
    if (!sb) return;
    await sb.from("connected_apps").delete().eq("id", row.id);
    if (editingId === row.id) { setEditingId(null); setForm(EMPTY); }
    await load();
  };

  return (
    <>
      <AdminPageHeader title="Aplikasi Terhubung (Portal SSO)" description="Daftarkan aplikasi sekolah lain agar dapat dimasuki dengan satu akun portal (Authorization Code + PKCE). Khusus Super Administrator." />
      {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border bg-white p-5">
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-bold text-navy-deep"><Power className="h-5 w-5 text-royal" aria-hidden /> Login SSO</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {ssoEnabled === null ? "Memuat status…" : ssoEnabled ? "Aktif — pengguna dapat masuk ke aplikasi terhubung melalui Portal SSO." : "Nonaktif — tombol SSO dimatikan dan endpoint authorize/token menolak permintaan baru."}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={ssoEnabled === true}
          disabled={ssoBusy || ssoEnabled === null}
          onClick={() => void toggleSso()}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${ssoEnabled ? "bg-emerald-500" : "bg-slate-300"}`}
          aria-label="Sakelar Login SSO"
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${ssoEnabled ? "left-7" : "left-1"}`} />
        </button>
      </Card>

      <Card className="mb-6 border bg-white p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy-deep">{editingId ? <KeyRound className="h-5 w-5 text-royal" aria-hidden /> : <Plus className="h-5 w-5 text-royal" aria-hidden />} {editingId ? "Ubah aplikasi" : "Tambahkan aplikasi"}</h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={save}>
          <label className="grid gap-1 text-sm"><span className="font-medium">Nama aplikasi *</span><input required value={form.name} onChange={(e) => set("name", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="cth. Aplikasi Perpustakaan Sekolah" /></label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Jenis</span>
            <select value={form.kind} onChange={(e) => set("kind", e.target.value)} className="rounded-lg border px-3 py-2"><option value="web">Web</option><option value="api">API</option><option value="mobile">Mobile</option></select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Status</span>
            <select value={form.status} onChange={(e) => set("status", e.target.value)} className="rounded-lg border px-3 py-2"><option value="segera">Segera (belum aktif)</option><option value="terhubung">Terhubung (SSO aktif)</option><option value="nonaktif">Nonaktif</option></select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-medium">URL aplikasi (halaman utama)</span><input value={form.url} onChange={(e) => set("url", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="https://aplikasi.sekolah…" /></label>
          <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-medium">Deskripsi singkat</span><input value={form.description} onChange={(e) => set("description", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="Dipakai pada hub Portal SSO" /></label>
          <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-medium">Redirect URI terdaftar (satu per baris)</span>
            <textarea rows={2} value={form.redirectUris} onChange={(e) => set("redirectUris", e.target.value)} className="rounded-lg border px-3 py-2 font-mono text-xs" placeholder={"https://aplikasi.sekolah/auth/callback"} />
            <span className="text-xs text-muted-foreground">Hanya redirect URI persis seperti tertulis di sini yang diterima authorize SSO. Kosongkan berarti URL aplikasi di atas dipakai sebagai satu-satunya tujuan.</span>
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : editingId ? "Simpan perubahan" : "Tambahkan aplikasi"}</Button>
            {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Batal ubah</Button>}
          </div>
        </form>
      </Card>

      <Card className="border bg-white p-5">
        <h2 className="font-bold text-navy-deep">Aplikasi terdaftar ({rows.length})</h2>
        {loading ? <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memuat…</p>
          : rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Belum ada aplikasi terhubung. Tambahkan aplikasi pertama Anda pada formulir di atas.</p>
          : <ul className="mt-3 grid gap-2">{rows.map((row) => {
            const clientId = String(row.config?.client_id ?? row.id);
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-cream px-3.5 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-navy-deep">{row.name ?? "-"} <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${row.status === "terhubung" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>{row.status ?? "segera"}</span></span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Client ID: <code className="font-mono">{clientId}</code></span>
                    <button type="button" onClick={() => { void navigator.clipboard?.writeText(clientId); setMessage("Client ID disalin."); }} className="inline-flex items-center gap-1 font-semibold text-royal hover:underline" aria-label={`Salin client ID ${row.name ?? ""}`}><Copy className="h-3 w-3" aria-hidden /> Salin</button>
                    <span>· {(row.config?.redirect_uris ?? []).length ? (row.config!.redirect_uris!).join(", ") : row.config?.url ?? "belum ada redirect URI"}</span>
                  </span>
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => edit(row)}>Ubah</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => void remove(row)}><Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden /> Hapus</Button>
              </li>
            );
          })}</ul>}
        <p className="mt-3 text-xs text-muted-foreground">Pengembang aplikasi: minta Authorization Code di <code className="font-mono">GET /api/sso/authorize</code> (wajib PKCE S256), tukar di <code className="font-mono">POST /api/sso/token</code>, lalu baca profil di <code className="font-mono">GET /api/sso/userinfo</code>. Client ID bersifat publik; tidak ada kata sandi yang dibagikan.</p>
      </Card>
    </>
  );
}

function existingIdFallback(row?: AppRow): string {
  return row?.id ?? "";
}
