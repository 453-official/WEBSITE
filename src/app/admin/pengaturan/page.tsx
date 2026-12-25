"use client";

import { useEffect, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getJsonSetting, saveJsonSetting } from "@/lib/services/settings-store";
import { DEFAULT_REGISTRATION_MESSAGES, type RegistrationMessages } from "@/lib/registration-messages";
import { ADMIN_NAV } from "@/lib/admin-nav";
import { MfaSettingsCard } from "@/components/admin/mfa-settings";
import { DEFAULT_GLOBAL_NOTICE, type GlobalNotice } from "@/lib/global-notice";

interface SiteForm { siteName: string; tagline: string; email: string; whatsapp: string; mapEmbedUrl: string; maintenanceMode: boolean; registrationMessages: RegistrationMessages; hiddenAdminMenus: string[]; globalNotice: GlobalNotice }

const EMPTY: SiteForm = { siteName: "", tagline: "", email: "", whatsapp: "", mapEmbedUrl: "", maintenanceMode: false, registrationMessages: { ...DEFAULT_REGISTRATION_MESSAGES }, hiddenAdminMenus: [], globalNotice: { ...DEFAULT_GLOBAL_NOTICE } };

export default function Page() {
  const [f, setF] = useState<SiteForm>(EMPTY);
  const [id, setId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noticeSnapshotRef = useRef<string>("");

  useEffect(() => {
    getJsonSetting<SiteForm>("site_settings").then(({ id, data, maintenanceMode }) => {
      setF({
        ...EMPTY, ...data, maintenanceMode: maintenanceMode ?? false,
        registrationMessages: { ...DEFAULT_REGISTRATION_MESSAGES, ...(data.registrationMessages ?? {}) },
        hiddenAdminMenus: Array.isArray(data.hiddenAdminMenus) ? data.hiddenAdminMenus : [],
        globalNotice: { ...DEFAULT_GLOBAL_NOTICE, ...(data.globalNotice ?? {}) },
      });
      noticeSnapshotRef.current = JSON.stringify({ ...(data.globalNotice ?? DEFAULT_GLOBAL_NOTICE) });
      setId(id);
    }).finally(() => setLoading(false));
  }, []);

  const set = (k: keyof SiteForm, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const setReg = (k: keyof RegistrationMessages, v: string) => setF((x) => ({ ...x, registrationMessages: { ...x.registrationMessages, [k]: v } }));
  const setNotice = (k: keyof GlobalNotice, v: string | boolean) => setF((x) => ({ ...x, globalNotice: { ...x.globalNotice, [k]: v } }));
  const toggleHidden = (href: string) =>
    setF((x) => ({ ...x, hiddenAdminMenus: x.hiddenAdminMenus.includes(href) ? x.hiddenAdminMenus.filter((h) => h !== href) : [...x.hiddenAdminMenus, href] }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setSaved(false); setError(null);
    try {
      const { maintenanceMode, ...rest } = f;
      const noticeCore = { enabled: f.globalNotice.enabled, title: f.globalNotice.title, body: f.globalNotice.body };
      const noticeChanged = JSON.stringify(noticeCore) !== JSON.stringify({ enabled: (() => { try { return JSON.parse(noticeSnapshotRef.current || "{}").enabled ?? false; } catch { return false; } })(), title: (() => { try { return JSON.parse(noticeSnapshotRef.current || "{}").title ?? ""; } catch { return ""; } })(), body: (() => { try { return JSON.parse(noticeSnapshotRef.current || "{}").body ?? ""; } catch { return ""; } })() });
      // Jaga perubahan panel visibilitas halaman yang mungkin terjadi setelah
      // form ini dimuat: baca kunci akses terbaru dan pertahankan apa adanya.
      const latestAccess = await getJsonSetting<{ pageAccessOverrides?: unknown; pageAccessHistory?: unknown }>("site_settings").catch(() => ({ data: {} as { pageAccessOverrides?: unknown; pageAccessHistory?: unknown } }));
      const preservedAccess: Record<string, unknown> = {};
      if (latestAccess.data.pageAccessOverrides !== undefined) preservedAccess.pageAccessOverrides = latestAccess.data.pageAccessOverrides;
      if (latestAccess.data.pageAccessHistory !== undefined) preservedAccess.pageAccessHistory = latestAccess.data.pageAccessHistory;
      const data = { ...rest, ...preservedAccess, globalNotice: noticeChanged ? { ...noticeCore, updatedAt: new Date().toISOString() } : f.globalNotice };
      await saveJsonSetting("site_settings", data, { id, maintenanceMode });
      if (noticeChanged) {
        setF((x) => ({ ...x, globalNotice: { ...noticeCore, updatedAt: data.globalNotice.updatedAt } }));
        noticeSnapshotRef.current = JSON.stringify(data.globalNotice);
      }
      setSaved(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan."); }
    finally { setBusy(false); }
  };

  return (<><AdminPageHeader title="Pengaturan website" description="Pengaturan umum situs. Tersimpan ke Supabase." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="max-w-3xl"><MfaSettingsCard /></div>
    <Card className="max-w-3xl border bg-white p-5">
      <form className="grid gap-3" onSubmit={save}>
        <label className="grid gap-1 text-sm"><span className="font-medium">Nama situs</span><input value={f.siteName} onChange={(e) => set("siteName", e.target.value)} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Tagline</span><input value={f.tagline} onChange={(e) => set("tagline", e.target.value)} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Email resmi</span><input value={f.email} onChange={(e) => set("email", e.target.value)} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">WhatsApp resmi</span><input value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="62xxxxxxxxxx" disabled={loading} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Peta (embed URL)</span><input value={f.mapEmbedUrl} onChange={(e) => set("mapEmbedUrl", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="https://www.google.com/maps?q=…&output=embed" disabled={loading} /></label>
        <fieldset className="grid gap-3 rounded-xl border border-royal/15 bg-royal/5 p-4">
          <legend className="px-1 text-sm font-bold text-navy-deep">Pesan Pendaftaran Akun Baru</legend>
          <p className="text-xs text-muted-foreground">Teks berikut tampil pada halaman registrasi dan halaman akun pengguna. Kosongkan tidak diperbolehkan — teks bawaan dipakai bila dikosongkan.</p>
          <label className="grid gap-1 text-sm"><span className="font-medium">Pesan pembuka (halaman registrasi)</span><textarea value={f.registrationMessages.intro} onChange={(e) => setReg("intro", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Pesan setelah terdaftar (email & kata sandi)</span><textarea value={f.registrationMessages.successEmail} onChange={(e) => setReg("successEmail", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Pesan setelah terdaftar (Google Login)</span><textarea value={f.registrationMessages.successGoogle} onChange={(e) => setReg("successGoogle", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Pesan status menunggu persetujuan (halaman akun)</span><textarea value={f.registrationMessages.pending} onChange={(e) => setReg("pending", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" disabled={loading} /></label>
        </fieldset>
        <fieldset className="grid gap-2 rounded-xl border border-royal/15 bg-royal/5 p-4">
          <legend className="px-1 text-sm font-bold text-navy-deep">Menu Dashboard Admin</legend>
          <p className="text-xs text-muted-foreground">Centang menu untuk <strong>menyembunyikannya</strong> dari sidebar dan daftar menu. Halaman tetap tersimpan dan berfungsi, hanya dapat dibuka lewat URL langsung oleh peran yang berhak.</p>
          <div className="mt-1 grid gap-1 sm:grid-cols-2">
            {ADMIN_NAV.map((m) => (
              <label key={m.href} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-royal" checked={f.hiddenAdminMenus.includes(m.href)} onChange={() => toggleHidden(m.href)} disabled={loading} />
                <span className={f.hiddenAdminMenus.includes(m.href) ? "text-muted-foreground line-through" : "text-navy-deep"}>{m.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-3 rounded-xl border border-royal/15 bg-royal/5 p-4">
          <legend className="px-1 text-sm font-bold text-navy-deep">Notifikasi Popup Semua Akun</legend>
          <p className="text-xs text-muted-foreground">Popup pemberitahuan sementara untuk <strong>semua pengguna yang login</strong> (semua peran & kategori) di seluruh halaman. Pengunjung yang belum login tidak melihatnya. Mengubah isi notifikasi membuatnya tampil kembali untuk semua orang.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.globalNotice.enabled} onChange={(e) => setNotice("enabled", e.target.checked)} className="h-4 w-4 accent-royal" disabled={loading} />Tampilkan popup notifikasi</label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Judul popup</span><input value={f.globalNotice.title} onChange={(e) => setNotice("title", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="cth. Pemberitahuan Sekolah" disabled={loading} /></label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Isi popup</span><textarea value={f.globalNotice.body} onChange={(e) => setNotice("body", e.target.value)} rows={3} className="rounded-lg border px-3 py-2" placeholder="Tulis pemberitahuan untuk seluruh akun login…" disabled={loading} /></label>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.maintenanceMode} onChange={(e) => set("maintenanceMode", e.target.checked)} className="h-4 w-4 accent-royal" disabled={loading} />Mode pemeliharaan</label>
        <div className="flex items-center gap-3"><Button type="submit" disabled={busy || loading}>{busy ? "Menyimpan…" : "Simpan"}</Button>{saved && <span className="text-sm text-emerald-700">Tersimpan ke Supabase.</span>}</div>
      </form>
    </Card></>);
}
