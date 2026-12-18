"use client";

import { useEffect, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SocialAccountRow, SOCIAL_STATUS_LABELS } from "@/components/school/social";
import { MOCK_SOCIAL_ACCOUNTS } from "@/lib/data/content";
import { listRows, saveRows } from "@/lib/services/settings-store";
import { RefCrud } from "@/components/admin/ref-crud";
import { createClient } from "@/lib/supabase/client";
import { uploadMediaFile } from "@/lib/supabase/upload-media";
import type { SocialConnectionStatus, SocialPlatformInfo } from "@/types";

const STATUSES = Object.keys(SOCIAL_STATUS_LABELS) as SocialConnectionStatus[];

function readVideoDurationSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(Number.isFinite(video.duration) ? video.duration : null); };
    video.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    video.src = url;
  });
}

export default function Page() {
  const [accounts, setAccounts] = useState<SocialPlatformInfo[]>(MOCK_SOCIAL_ACCOUNTS);
  const [existingIds, setExistingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  // Cerita beranda (1×24 jam)
  const [storyCaption, setStoryCaption] = useState("");
  const [storyLink, setStoryLink] = useState("");
  const [storyBusy, setStoryBusy] = useState(false);
  const [storyMsg, setStoryMsg] = useState<string | null>(null);
  const [storyIsError, setStoryIsError] = useState(false);
  const [activeStories, setActiveStories] = useState<{ id: string; caption: string; thumbnail_url: string | null; published_at: string | null }[]>([]);
  const storyFileRef = useRef<HTMLInputElement | null>(null);

  const loadStories = async () => {
    try {
      const sb = createClient();
      if (!sb) return;
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data } = await sb.from("social_posts").select("id,caption,thumbnail_url,published_at").eq("type", "story").gte("published_at", cutoff).order("published_at", { ascending: false });
      setActiveStories(((data ?? []) as unknown) as { id: string; caption: string; thumbnail_url: string | null; published_at: string | null }[]);
    } catch { /* daftar cerita opsional */ }
  };

  useEffect(() => {
    listRows<Record<string, unknown>>("social_accounts", { column: "order_idx" }).then((rows) => {
      if (rows.length) {
        setExistingIds(rows.map((r) => String(r.id)));
        setAccounts(rows.map((r) => ({
          id: String(r.id),
          platform: (String(r.platform) as SocialPlatformInfo["platform"]) || "lainnya",
          label: String(r.label ?? ""),
          url: r.url ? String(r.url) : null,
          username: r.username ? String(r.username) : null,
          enabled: r.enabled !== false,
          order: Number(r.order_idx ?? 0),
          showFeed: r.show_feed !== false,
          connectionStatus: (String(r.connection_status) as SocialConnectionStatus) || "belum_dikonfigurasi",
        })).sort((a, b) => a.order - b.order));
      }
    }).finally(() => setLoading(false));
  }, []);

  const update = (id: string, patch: Partial<SocialPlatformInfo>) => setAccounts((a) => a.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (id: string, dir: -1 | 1) => {
    const list = [...accounts].sort((a, b) => a.order - b.order); const i = list.findIndex((x) => x.id === id); const j = i + dir;
    if (j < 0 || j >= list.length) return; const order = list[i].order; update(list[i].id, { order: list[j].order }); update(list[j].id, { order });
  };

  const save = async () => {
    setBusy(true); setSaved(false); setError(null);
    try {
      const sorted = [...accounts].sort((a, b) => a.order - b.order);
      const payload = sorted.map((a, idx) => ({
        id: a.id,
        platform: a.platform,
        label: a.label,
        url: a.url || null,
        username: a.username || null,
        enabled: a.enabled,
        order_idx: idx + 1,
        show_feed: a.showFeed,
        connection_status: a.connectionStatus,
      }));
      await saveRows("social_accounts", payload as unknown as Record<string, unknown>[], existingIds);
      setSaved(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyimpan."); }
    finally { setBusy(false); }
  };

  const syncNow = async () => {
    setSyncing(true); setSyncMsg(null); setError(null);
    try {
      const res = await fetch("/api/social/sync", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || data.ok === false) throw new Error(data.error || "Gagal menyinkronkan.");
      setSyncMsg(data.message || "Sinkronisasi selesai.");
      // muat ulang status terbaru
      const rows = await listRows<Record<string, unknown>>("social_accounts", { column: "order_idx" });
      if (rows.length) {
        setAccounts(rows.map((r) => ({
          id: String(r.id), platform: (String(r.platform) as SocialPlatformInfo["platform"]) || "lainnya",
          label: String(r.label ?? ""), url: r.url ? String(r.url) : null, username: r.username ? String(r.username) : null,
          enabled: r.enabled !== false, order: Number(r.order_idx ?? 0), showFeed: r.show_feed !== false,
          connectionStatus: (String(r.connection_status) as SocialConnectionStatus) || "belum_dikonfigurasi",
        })).sort((a, b) => a.order - b.order));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menyinkronkan."); }
    finally { setSyncing(false); }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await loadStories();
      if (!active) return;
    })();
    return () => { active = false; };
    // loadStories membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, []);

  const publishStory = async () => {
    const file = storyFileRef.current?.files?.[0];
    if (!file) { setStoryIsError(true); setStoryMsg("Pilih foto atau video cerita terlebih dahulu."); return; }
    if (file.type.startsWith("video/")) {
      // Validasi durasi cerita: maksimal 10 menit sebelum diunggah.
      const dur = await readVideoDurationSeconds(file);
      if (dur !== null && dur > 10 * 60) {
        setStoryIsError(true);
        setStoryMsg(`Video cerita melebihi 10 menit (durasi ${Math.floor(dur / 60)} menit ${Math.round(dur % 60)} detik). Potong video sebelum menerbitkan.`);
        return;
      }
    }
    setStoryBusy(true); setStoryMsg(null); setStoryIsError(false);
    try {
      const uploaded = await uploadMediaFile(file, "stories");
      if (uploaded.simulated) throw new Error("Penyimpanan media belum tersedia (Supabase belum dikonfigurasi). Cerita tidak diterbitkan.");
      // Insert lewat API server (terverifikasi sesi admin) — insert langsung dari klien ditolak RLS.
      const res = await fetch("/api/admin/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", url: uploaded.url, caption: storyCaption.trim(), link: storyLink.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || data.ok === false) throw new Error(data.error || "Gagal menerbitkan cerita.");
      setStoryMsg("Cerita diterbitkan — tampil di beranda selama 1×24 jam sejak sekarang, lalu otomatis hilang.");
      setStoryCaption(""); setStoryLink("");
      if (storyFileRef.current) storyFileRef.current.value = "";
      await loadStories();
    } catch (err) {
      setStoryIsError(true);
      setStoryMsg(err instanceof Error ? err.message : "Gagal menerbitkan cerita.");
    } finally { setStoryBusy(false); }
  };

  const deleteStory = async (id: string) => {
    if (!window.confirm("Hapus cerita ini dari beranda? Cerita yang dihapus tidak lagi tampil.")) return;
    try {
      const res = await fetch("/api/admin/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || data.ok === false) throw new Error(data.error || "Gagal menghapus cerita.");
      await loadStories();
    } catch (err) { setStoryIsError(true); setStoryMsg(err instanceof Error ? err.message : "Gagal menghapus cerita."); }
  };

  return (<><AdminPageHeader title="Media sosial" description="Kelola akun resmi sekolah, tautan, dan postingan yang tampil di situs. Tersimpan ke Supabase." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="mb-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">Isi URL akun resmi yang sudah dikonfirmasi, simpan, lalu klik <strong>Sinkronkan sekarang</strong>. Status koneksi diperbarui dari tautan resmi yang terisi. Pengambilan postingan otomatis baru aktif setelah kredensial API resmi tiap platform dikonfigurasi (tanpa scraping); untuk sekarang postingan dikelola lewat daftar “Postingan media sosial” di bawah.</div>
    <Card className="mb-6 border bg-white p-5">
      <h2 className="mb-4 font-bold text-navy-deep">Akun Media Sosial</h2>
      {loading ? <p className="text-sm text-muted-foreground">Memuat…</p> : <div className="grid gap-3">
        {[...accounts].sort((a, b) => a.order - b.order).map((acc) => (
          <div key={acc.id} className="rounded-xl border p-3">
            <SocialAccountRow account={acc} onToggle={(id, enabled) => update(id, { enabled })} onChange={update} />
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1 text-xs"><span className="font-medium">URL akun resmi</span><input value={acc.url ?? ""} onChange={(e) => update(acc.id, { url: e.target.value || null })} placeholder="https://…" className="rounded-lg border px-2 py-1.5" /></label>
              <label className="grid gap-1 text-xs"><span className="font-medium">Username</span><input value={acc.username ?? ""} onChange={(e) => update(acc.id, { username: e.target.value || null })} placeholder="nama akun" className="rounded-lg border px-2 py-1.5" /></label>
              <label className="grid gap-1 text-xs"><span className="font-medium">Status koneksi</span><select value={acc.connectionStatus} onChange={(e) => update(acc.id, { connectionStatus: e.target.value as SocialConnectionStatus })} className="rounded-lg border px-2 py-1.5">{STATUSES.map((s) => <option key={s} value={s}>{SOCIAL_STATUS_LABELS[s]}</option>)}</select></label>
              <div className="flex flex-col gap-1.5 text-xs">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={acc.showFeed} onChange={(e) => update(acc.id, { showFeed: e.target.checked })} className="h-3.5 w-3.5 accent-royal" />Tampilkan konten</label>
                <div className="flex gap-1"><button type="button" onClick={() => move(acc.id, -1)} className="rounded border px-2 py-1 hover:bg-cream">↑</button><button type="button" onClick={() => move(acc.id, 1)} className="rounded border px-2 py-1 hover:bg-cream">↓</button><span className="self-center">Urutan</span></div>
              </div>
            </div>
          </div>
        ))}
      </div>}
      <div className="mt-4 flex items-center gap-3"><Button onClick={save} disabled={busy || loading}>{busy ? "Menyimpan…" : "Simpan akun"}</Button>{saved && <span className="text-sm text-emerald-700">Tersimpan ke Supabase.</span>}</div>
    </Card>

    <Card className="mb-6 border bg-white p-5">
      <h2 className="mb-3 font-bold text-navy-deep">Sinkronisasi Konten</h2>
      <p className="text-sm text-muted-foreground">Menyinkronkan status akun resmi berdasarkan tautan yang tersimpan. Video YouTube terbaru (≤72 jam) terdeteksi otomatis lewat RSS resmi kanal dan dicatat sebagai postingan baru sehingga badge “Postingan Baru” menyala pada thumbnail akun. Instagram/Facebook/TikTok: badge menyala dari postingan yang Anda catat pada daftar di bawah — deteksi otomatisnya menunggu kredensial API resmi tiap platform (tanpa scraping).</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={syncNow} disabled={syncing || loading}>{syncing ? "Menyinkronkan…" : "Sinkronkan sekarang"}</Button>
        {syncMsg && <span className="text-sm text-emerald-700">{syncMsg}</span>}
      </div>
    </Card>

    <Card className="mb-6 border bg-white p-5">
      <h2 className="mb-1 font-bold text-navy-deep">Cerita Beranda (1×24 jam)</h2>
      <p className="text-sm text-muted-foreground">Cerita tampil sebagai lingkaran di beranda dan hanya bertahan <strong>1×24 jam</strong> sejak diterbitkan — setelah itu otomatis hilang dari beranda. Jika tidak ada cerita aktif, bagian cerita di beranda tidak tampil sama sekali (tidak ada ruang kosong). Cerita tidak ikut tampil di feed media sosial.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm"><span className="font-medium">Foto / video cerita</span><span className="text-xs font-normal text-muted-foreground"> — video maksimal 10 menit, kualitas tidak dibatasi selama masih wajar (maks. 200 MB)</span><input ref={storyFileRef} type="file" accept="image/*,video/*" className="rounded-lg border px-2 py-1.5" /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Tautan (opsional)</span><input value={storyLink} onChange={(e) => setStoryLink(e.target.value)} placeholder="https://… (dibuka dengan persetujuan keluar situs)" className="rounded-lg border px-2 py-1.5" /></label>
      </div>
      <label className="mt-3 grid gap-1 text-sm"><span className="font-medium">Keterangan cerita</span><textarea value={storyCaption} onChange={(e) => setStoryCaption(e.target.value)} rows={2} placeholder="Teks yang tampil pada cerita…" className="rounded-lg border px-2 py-1.5" /></label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={publishStory} disabled={storyBusy}>{storyBusy ? "Menerbitkan…" : "Terbitkan cerita"}</Button>
        {storyMsg && <span className={storyIsError ? "text-sm text-red-700" : "text-sm text-emerald-700"}>{storyMsg}</span>}
      </div>
      {activeStories.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {activeStories.map((s) => {
            const isVideo = s.thumbnail_url ? /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(s.thumbnail_url) : false;
            const expires = s.published_at ? new Date(Date.parse(s.published_at) + 24 * 60 * 60 * 1000) : null;
            return (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border bg-cream px-3 py-2 text-sm">
                {s.thumbnail_url ? (isVideo ? <video src={s.thumbnail_url} muted playsInline preload="metadata" className="h-11 w-11 shrink-0 rounded-lg object-cover" /> : <img src={s.thumbnail_url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />) : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-navy-deep">{s.caption.trim() || "Cerita tanpa keterangan"}</span>
                  <span className="block text-xs text-muted-foreground">{s.published_at ? new Date(s.published_at).toLocaleString("id-ID") : "-"}{expires && !Number.isNaN(expires.getTime()) ? ` · hilang ${expires.toLocaleString("id-ID")}` : ""}</span>
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => void deleteStory(s.id)}>Hapus</Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>

    <div className="mb-6">
      <RefCrud
        hideHeader
        table="social_posts"
        title="Postingan media sosial"
        description="Kelola postingan yang tampil di beranda dan halaman media sosial."
        orderBy="published_at"
        searchKeys={["caption", "author", "platform"]}
        defaults={{ is_simulation: false, type: "image", platform: "instagram" }}
        fields={[
          { key: "platform", label: "Platform", type: "select", options: [
            { value: "instagram", label: "Instagram" }, { value: "facebook", label: "Facebook" },
            { value: "youtube", label: "YouTube" }, { value: "tiktok", label: "TikTok" },
            { value: "whatsapp", label: "WhatsApp" }, { value: "lainnya", label: "Lainnya" },
          ] },
          { key: "author", label: "Penulis/akun" },
          { key: "caption", label: "Caption", placeholder: "Teks postingan" },
          { key: "thumbnail_url", label: "Thumbnail (URL)" },
          { key: "url", label: "Tautan postingan asli" },
          { key: "published_at", label: "Tanggal terbit", type: "date" },
          { key: "type", label: "Jenis", type: "select", options: [{ value: "image", label: "Foto" }, { value: "video", label: "Video" }, { value: "story", label: "Cerita beranda (1×24 jam)" }] },
          { key: "is_simulation", label: "Tandai sebagai simulasi", type: "checkbox" },
        ]}
      />
    </div>

  </>);
}
