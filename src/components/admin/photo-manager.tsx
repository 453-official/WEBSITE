"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ImagePlus, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { GALLERY_TAXONOMY, getGallerySubCategories, normalizeGalleryCategory, type GalleryTaxonomyEntry } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/supabase/upload-media";
import { mirrorToDriveInBackground } from "@/lib/drive-taxonomy";
import { galleryPhotoSrc } from "@/lib/drive-url";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isUuid } from "@/lib/data/news-db";
import { createMockCollection, uid } from "@/lib/services/mock-store";
import { MOCK_ALBUMS, MOCK_PHOTOS } from "@/lib/data/content";
import type { GalleryPhoto } from "@/types";

const STORAGE_KEY = "admin.galeri";
const BUCKET = "media";

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const bool = (v: unknown): boolean => v === true || v === "true";
const dateOnly = (v: unknown): string => (typeof v === "string" && v ? v.slice(0, 10) : "");
const statusOf = (v: unknown): GalleryPhoto["status"] => (v === "draft" || v === "scheduled" || v === "archived" || v === "published" ? v : "draft");

const photoFromRow = (r: Row): GalleryPhoto => ({
  id: str(r.id),
  src: galleryPhotoSrc(r),
  caption: str(r.caption),
  category: str(r.category),
  parentCategory: str(r.parent_category) || undefined,
  academicYear: str(r.academic_year),
  albumId: str(r.album_id) || undefined,
  date: dateOnly(r.date),
  featured: bool(r.featured),
  order: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
  originalName: str(r.original_name) || undefined,
  cropRatio: str(r.crop_ratio) || undefined,
  compressed: bool(r.compressed),
  status: statusOf(r.status),
  createdAt: str(r.created_at),
  updatedAt: str(r.created_at),
});

export function PhotoManager() {
  const configured = isSupabaseConfigured();
  const [collection] = useState(() => createMockCollection<GalleryPhoto>(STORAGE_KEY, MOCK_PHOTOS));
  const [photos, setPhotos] = useState<GalleryPhoto[]>(() => (configured ? [] : collection.list().sort((a, b) => a.order - b.order)));
  const [loading, setLoading] = useState(configured);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ key: string; file: File; name: string; url: string; caption: string; category: string; parentCategory: string; error?: string }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);

  const [albums, setAlbums] = useState<{ id: string; title: string }[]>(MOCK_ALBUMS.map((a) => ({ id: a.id, title: a.title })));
  const [taxonomy, setTaxonomy] = useState<GalleryTaxonomyEntry[]>(GALLERY_TAXONOMY);
  const [draftTaxonomy, setDraftTaxonomy] = useState<GalleryTaxonomyEntry[]>(GALLERY_TAXONOMY);
  const [newMainName, setNewMainName] = useState("");
  const [newSubNames, setNewSubNames] = useState<Record<string, string>>({});
  const [savingTax, setSavingTax] = useState(false);

  const refresh = async () => {
    const sb = createClient();
    if (!sb) { setPhotos(collection.list().sort((a, b) => a.order - b.order)); return; }
    const { data: albumRows } = await sb.from("gallery_albums").select("id,title").order("date", { ascending: false });
    if (albumRows?.length) setAlbums((albumRows as Row[]).map((r) => ({ id: str(r.id), title: str(r.title) })));
    const { data: taxRows } = await sb.from("gallery_category_settings").select("data").eq("scope", "global").limit(1);
    const rawTax = (taxRows?.[0] as Row | undefined)?.data as Record<string, unknown> | undefined;
    if (Array.isArray(rawTax?.taxonomy)) {
      const parsed: GalleryTaxonomyEntry[] = [];
      for (const item of rawTax.taxonomy as Record<string, unknown>[]) {
        const main = String(item?.main ?? "").trim();
        const subs = Array.isArray(item?.subs) ? (item.subs as unknown[]).map((x) => String(x).trim()).filter(Boolean) : [];
        if (main) parsed.push({ main, subs: Array.from(new Set(subs)) });
      }
      if (parsed.length) { setTaxonomy(parsed); setDraftTaxonomy(parsed); }
    }
    const { data, error: err } = await sb.from("gallery_photos").select("*").order("order_idx", { ascending: true });
    if (err) setError(err.message); else setPhotos(((data ?? []) as Row[]).map(photoFromRow));
  };

  useEffect(() => {
    if (!configured) return;
    void (async () => {
      await refresh();
      try {
        const res = await fetch("/api/admin/drive-mirror", { cache: "no-store" });
        const d = (await res.json().catch(() => ({}))) as { updated?: number };
        if (res.ok && (d.updated ?? 0) > 0) await refresh();
      } catch { /* sinkron cermin bersifat best-effort */ }
    })().finally(() => setLoading(false));
  }, [configured]);

  // Pratinjau dibuat dari thumbnail kecil (maks 480px) berurutan agar memilih
  // banyak foto besar di HP tidak memuat semua foto resolusi penuh ke memori.
  // Berkas asli tetap disimpan untuk unggahan; thumbnail hanya untuk tampil.
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const defaultMain = taxonomy[0]?.main ?? "";
    const sub = getGallerySubCategories(defaultMain, taxonomy)[0] ?? "";
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      let url: string;
      try {
        const thumb = await compressImage(f, { maxDimension: 480, quality: 0.72 });
        url = URL.createObjectURL(thumb);
      } catch {
        url = URL.createObjectURL(f);
      }
      const item = { key: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`, file: f, name: f.name, url, caption: f.name.replace(/\.[^.]+$/, ""), category: sub, parentCategory: defaultMain };
      setPending((p) => [...p, item]);
    }
  };

  const commitPending = async () => {
    if (busy || pending.length === 0) return;
    setError(null);
    const sb = createClient();
    if (!sb) {
      const maxOrder = Math.max(0, ...photos.map((p) => p.order));
      pending.forEach((p, i) => collection.add({ id: uid("photo"), src: p.url, caption: p.caption, category: p.category, parentCategory: p.parentCategory, academicYear: "2025/2026", date: new Date().toISOString().slice(0, 10), featured: false, order: maxOrder + i + 1, status: "draft", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), originalName: p.name }));
      setPending([]); await refresh(); return;
    }
    const batch = [...pending];
    const succeededKeys = new Set<string>();
    const failureByKey = new Map<string, string>();
    setPending((prev) => prev.map((p) => (p.error ? { ...p, error: undefined } : p)));
    setBusy(true);
    try {
      let nextOrder = Math.max(0, ...photos.map((p) => p.order));
      // Satu-satu berurutan (aman di HP). Galat satu berkas dicatat pada kartunya
      // dan tidak menggagalkan berkas berikutnya — cara lama memakai satu
      // try/catch untuk seluruh loop, jadi satu kegagalan membatalkan semua
      // sisanya dan retry mengunggah ulang yang sebenarnya sudah berhasil.
      let settledCount = 0;
      for (const p of batch) {
        settledCount += 1;
        setUploadProgress(`Mengunggah ${settledCount}/${batch.length}: ${p.name}`);
        let uploadedPath: string | null = null;
        try {
          const uploadFile = await compressImage(p.file);
          const ext = uploadFile.name.includes(".") ? uploadFile.name.split(".").pop()?.toLowerCase() || "jpg" : "jpg";
          const path = `gallery/${new Date().getFullYear()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          uploadedPath = path;
          const up = await sb.storage.from(BUCKET).upload(path, uploadFile, { cacheControl: "3600", upsert: false });
          if (up.error) throw new Error(up.error.message.includes("Bucket not found") ? "Bucket media belum tersedia di Supabase Storage." : up.error.message);
          const { data: pub } = sb.storage.from(BUCKET).getPublicUrl(path);
          const row: Record<string, unknown> = { url: pub.publicUrl, storage_path: path, caption: p.caption, category: p.category, parent_category: p.parentCategory || null, academic_year: "2025/2026", date: new Date().toISOString().slice(0, 10), featured: false, order_idx: nextOrder + 1, status: "draft", original_name: p.name };
          let ins = await sb.from("gallery_photos").insert(row);
          if (ins.error && /parent_category/.test(ins.error.message)) {
            // Kolom parent_category belum ada (migrasi 0016 belum dijalankan): simpan tanpa kolom itu.
            const { parent_category: _omit, ...rowTanpaParent } = row;
            ins = await sb.from("gallery_photos").insert(rowTanpaParent);
          }
          if (ins.error) throw new Error(ins.error.message);
          nextOrder += 1;
          succeededKeys.add(p.key);
          mirrorToDriveInBackground({
            storagePath: path,
            publicUrl: pub.publicUrl,
            parentCategory: p.parentCategory,
            category: p.category,
            academicYear: String(row.academic_year),
            fileName: p.name,
            mimeType: uploadFile.type || undefined
          });
        } catch (e) {
          // Berkas terlanjur di Storage tetapi barisnya gagal disimpan: buang
          // agar tidak menumpuk objek yatim saat pengguna mencoba lagi.
          if (uploadedPath) {
            try { await sb.storage.from(BUCKET).remove([uploadedPath]); } catch { /* pembersihan bersifat best-effort */ }
          }
          failureByKey.set(p.key, e instanceof Error ? e.message : "Gagal mengunggah foto.");
        }
      }
    } finally { setBusy(false); setUploadProgress(null); }
    if (succeededKeys.size) {
      batch.filter((p) => succeededKeys.has(p.key)).forEach((p) => URL.revokeObjectURL(p.url));
      setPending((prev) => prev.filter((p) => !succeededKeys.has(p.key)).map((p) => (failureByKey.has(p.key) ? { ...p, error: failureByKey.get(p.key) } : p)));
      try { await refresh(); } catch { /* muat ulang bersifat best-effort */ }
    } else {
      setPending((prev) => prev.map((p) => (failureByKey.has(p.key) ? { ...p, error: failureByKey.get(p.key) } : p)));
    }
    if (failureByKey.size) {
      setError(`${failureByKey.size} foto gagal diunggah, ${succeededKeys.size} berhasil. Foto yang gagal tetap di pratinjau dengan pesan galatnya masing-masing — perbaiki lalu klik “Tambahkan ke galeri” lagi; yang sudah berhasil tidak akan terunggah ulang.`);
    }
  };

  const update = async (id: string, patch: Partial<GalleryPhoto>) => {
    setError(null);
    const sb = createClient();
    if (!sb || !isUuid(id)) { collection.update(id, patch); await refresh(); return; }
    const row: Record<string, unknown> = {};
    if (patch.src !== undefined) row.url = patch.src;
    if (patch.originalName !== undefined) row.original_name = patch.originalName;
    if (patch.caption !== undefined) row.caption = patch.caption;
    if (patch.category !== undefined) row.category = patch.category;
    if (patch.parentCategory !== undefined) row.parent_category = patch.parentCategory || null;
    if (patch.date !== undefined) row.date = patch.date || null;
    if (patch.albumId !== undefined) row.album_id = patch.albumId || null;
    if (patch.featured !== undefined) row.featured = patch.featured;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.order !== undefined) row.order_idx = patch.order;
    let { error: err } = await sb.from("gallery_photos").update(row).eq("id", id);
    if (err && /parent_category/.test(err.message) && "parent_category" in row) {
      const { parent_category: _omit, ...rowTanpaParent } = row;
      ({ error: err } = await sb.from("gallery_photos").update(rowTanpaParent).eq("id", id));
    }
    if (err) setError(err.message); else await refresh();
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus foto ini?")) return;
    setError(null);
    const sb = createClient();
    if (!sb || !isUuid(id)) { collection.remove(id); await refresh(); return; }
    const { error: err } = await sb.from("gallery_photos").delete().eq("id", id);
    if (err) setError(err.message); else await refresh();
  };

  const replacePhoto = async (file: File | undefined) => {
    const id = replaceId;
    setReplaceId(null);
    if (!file || !id) return;
    setError(null);
    const sb = createClient();
    if (!sb || !isUuid(id)) { collection.update(id, { src: URL.createObjectURL(file), originalName: file.name }); await refresh(); return; }
    setBusy(true);
    try {
      const uploadFile = await compressImage(file);
      const ext = uploadFile.name.includes(".") ? uploadFile.name.split(".").pop()?.toLowerCase() || "jpg" : "jpg";
      const path = `gallery/replace/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, uploadFile, { cacheControl: "3600", upsert: false });
      if (up.error) throw new Error(up.error.message);
      const { data: pub } = sb.storage.from(BUCKET).getPublicUrl(path);
      const { error: err } = await sb.from("gallery_photos").update({ url: pub.publicUrl, storage_path: path, original_name: file.name }).eq("id", id);
      if (err) throw new Error(err.message);
      const existing = photos.find((item) => item.id === id);
      mirrorToDriveInBackground({
        storagePath: path,
        publicUrl: pub.publicUrl,
        parentCategory: existing?.parentCategory ?? "",
        category: existing?.category ?? "",
        academicYear: existing?.academicYear ?? String(new Date().getFullYear()),
        fileName: file.name,
        mimeType: uploadFile.type || undefined
      });
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal mengganti foto."); }
    finally { setBusy(false); }
  };

  const publishAllDrafts = async () => {
    const drafts = photos.filter((p) => p.status === "draft");
    if (!drafts.length) return;
    setError(null); setBusy(true);
    try {
      const sb = createClient();
      const uuidIds = drafts.filter((p) => isUuid(p.id)).map((p) => p.id);
      drafts.filter((p) => !isUuid(p.id)).forEach((p) => collection.update(p.id, { status: "published" }));
      if (sb && uuidIds.length) {
        const { error: err } = await sb.from("gallery_photos").update({ status: "published" }).in("id", uuidIds);
        if (err) throw new Error(err.message);
      }
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menerbitkan draft."); }
    finally { setBusy(false); }
  };

  const move = async (id: string, dir: -1 | 1) => {
    const list = [...photos].sort((a, b) => a.order - b.order);
    const i = list.findIndex((p) => p.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const a = list[i], b = list[j];
    const sb = createClient();
    if (!sb || !isUuid(a.id) || !isUuid(b.id)) { collection.update(a.id, { order: b.order }); collection.update(b.id, { order: a.order }); await refresh(); return; }
    await sb.from("gallery_photos").update({ order_idx: b.order }).eq("id", a.id);
    await sb.from("gallery_photos").update({ order_idx: a.order }).eq("id", b.id);
    await refresh();
  };

  const saveTaxonomy = async () => {
    setError(null); setSavingTax(true);
    try {
      const clean = draftTaxonomy
        .map((t) => ({ main: t.main.trim(), subs: Array.from(new Set(t.subs.map((x) => x.trim()).filter(Boolean))) }))
        .filter((t) => t.main);
      if (!clean.length) throw new Error("Minimal satu kategori utama diperlukan.");
      const sb = createClient();
      if (!sb) { setTaxonomy(clean); setDraftTaxonomy(clean); setError("Mode simulasi: perubahan kategori hanya berlaku di perangkat ini."); return; }
      const { error: err } = await sb.from("gallery_category_settings").upsert({ scope: "global", data: { taxonomy: clean }, updated_at: new Date().toISOString() }, { onConflict: "scope" });
      if (err) throw new Error(err.message.includes("gallery_category_settings") ? "Tabel gallery_category_settings belum ada. Jalankan migrasi 0020 di Supabase SQL Editor." : err.message);
      setTaxonomy(clean); setDraftTaxonomy(clean);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyimpan kategori."); }
    finally { setSavingTax(false); }
  };

  return (
    <div className="grid gap-6">
      {configured ? <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Terhubung Supabase.</strong> Foto diunggah ke Storage bucket <code>media</code> dan tampil di galeri publik setelah diterbitkan.</p> : <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi.</strong> Supabase belum terkonfigurasi; foto hanya lokal di perangkat ini.</p>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div
        className="rounded-2xl border-2 border-dashed border-royal/30 bg-white p-6 text-center transition-colors hover:border-royal/60"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void onFiles(e.dataTransfer.files); }}
      >
        <ImagePlus className="mx-auto h-8 w-8 text-royal" aria-hidden />
        <p className="mt-2 font-semibold text-navy-deep">Upload foto tunggal atau banyak sekaligus</p>
        <p className="mt-1 text-sm text-muted-foreground">{configured ? "Foto disimpan ke Supabase Storage (otomatis diperkecil maks. 1920px). Seret & letakkan file di sini, atau pilih dari HP/komputer. Tambahkan sebagai Draft lalu terbitkan." : "Mode simulasi lokal."}</p>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
        <input ref={replaceRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void replacePhoto(e.target.files?.[0]); e.target.value = ""; }} />
        <Button className="mt-4" onClick={() => fileRef.current?.click()} disabled={busy}><Upload className="h-4 w-4" /> Pilih Foto</Button>
      </div>

      {/* Kelola kategori utama & sub-kategori galeri */}
      <details className="group rounded-2xl border bg-white p-4">
        <summary className="cursor-pointer list-none font-bold text-navy-deep">
          Kelola Kategori & Sub-kategori Galeri
          <span className="ml-2 text-xs font-semibold text-royal group-hover:underline">Buka untuk menambah/mengurangi</span>
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">Perubahan disimpan ke database dan langsung dipakai pada dropdown form galeri serta halaman galeri publik. Foto pada kategori yang dihapus tetap ada dan tampil pada kelompok “Lainnya”.</p>
        <div className="mt-3 grid gap-3">
          {draftTaxonomy.map((t, ti) => (
            <div key={ti} className="rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <input value={t.main} onChange={(e) => setDraftTaxonomy((arr) => arr.map((x, xi) => xi === ti ? { ...x, main: e.target.value } : x))} className="min-w-[200px] flex-1 rounded-lg border px-3 py-2 text-sm font-semibold" aria-label={`Nama kategori utama ${ti + 1}`} />
                <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => { if (confirm(`Hapus kategori utama "${t.main}"? Foto di dalamnya tetap ada sebagai data lama.`)) setDraftTaxonomy((arr) => arr.filter((_, xi) => xi !== ti)); }}>Hapus Kategori</Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {t.subs.map((s, si) => (
                  <span key={s} className="inline-flex items-center gap-1 rounded-full bg-royal/10 py-1 pl-3 pr-1.5 text-xs font-semibold text-royal">
                    {s}
                    <button type="button" aria-label={`Hapus sub-kategori ${s}`} className="grid h-5 w-5 place-items-center rounded-full bg-white text-red-600 shadow-sm" onClick={() => setDraftTaxonomy((arr) => arr.map((x, xi) => xi === ti ? { ...x, subs: x.subs.filter((_, sxi) => sxi !== si) } : x))}>×</button>
                  </span>
                ))}
                {t.subs.length === 0 && <span className="text-xs text-muted-foreground">Belum ada sub-kategori.</span>}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={newSubNames[t.main] ?? ""} onChange={(e) => setNewSubNames((n) => ({ ...n, [t.main]: e.target.value }))} placeholder="Nama sub-kategori baru" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" aria-label={`Sub-kategori baru untuk ${t.main}`} />
                <Button type="button" size="sm" variant="outline" onClick={() => { const v = (newSubNames[t.main] ?? "").trim(); if (!v) return; setDraftTaxonomy((arr) => arr.map((x, xi) => xi === ti && !x.subs.includes(v) ? { ...x, subs: [...x.subs, v] } : x)); setNewSubNames((n) => ({ ...n, [t.main]: "" })); }}>Tambah Sub</Button>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <input value={newMainName} onChange={(e) => setNewMainName(e.target.value)} placeholder="Nama kategori utama baru" className="min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-sm" aria-label="Nama kategori utama baru" />
            <Button type="button" variant="outline" onClick={() => { const v = newMainName.trim(); if (!v) return; setDraftTaxonomy((arr) => arr.some((x) => x.main === v) ? arr : [...arr, { main: v, subs: [] }]); setNewMainName(""); }}>Tambah Kategori Utama</Button>
          </div>
          <div className="flex items-center gap-3">
            <Button disabled={savingTax} onClick={saveTaxonomy}>{savingTax ? "Menyimpan…" : "Simpan Kategori ke Database"}</Button>
            <Button type="button" variant="ghost" disabled={savingTax} onClick={() => setDraftTaxonomy(taxonomy)}>Urungkan Perubahan</Button>
          </div>
        </div>
      </details>

      {pending.length > 0 && (
        <div className="rounded-2xl border bg-white p-4">
          <h3 className="mb-3 font-bold text-navy-deep">Pratinjau sebelum upload ({pending.length})</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((p, i) => (
              <div key={p.key} className="rounded-xl border p-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted"><Image src={p.url} alt={p.name} fill sizes="200px" className="object-cover" unoptimized /></div>
                {p.error && <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700">{p.name}: {p.error}</p>}
                <input value={p.caption} onChange={(e) => setPending((arr) => arr.map((x, idx) => idx === i ? { ...x, caption: e.target.value } : x))} placeholder="Caption" aria-label="Caption" className="mt-2 w-full rounded border px-2 py-1 text-sm" />
                <div className="mt-2 grid gap-1.5">
                  <select value={p.parentCategory} onChange={(e) => setPending((arr) => arr.map((x, idx) => idx === i ? { ...x, parentCategory: e.target.value, category: getGallerySubCategories(e.target.value, taxonomy)[0] ?? "" } : x))} className="w-full rounded border px-2 py-1 text-xs" aria-label="Kategori Utama">{taxonomy.map((t) => <option key={t.main} value={t.main}>{t.main}</option>)}</select>
                  <select value={p.category} onChange={(e) => setPending((arr) => arr.map((x, idx) => idx === i ? { ...x, category: e.target.value } : x))} className="w-full rounded border px-2 py-1 text-xs" aria-label="Sub-kategori">{getGallerySubCategories(p.parentCategory, taxonomy).map((c) => <option key={c} value={c}>{c}</option>)}</select>
                </div>
                <button type="button" onClick={() => { URL.revokeObjectURL(p.url); setPending((arr) => arr.filter((_, idx) => idx !== i)); }} className="mt-2 text-xs text-red-600 hover:underline">Batalkan</button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => { pending.forEach((x) => URL.revokeObjectURL(x.url)); setPending([]); }} disabled={busy}>Batal</Button><Button onClick={() => void commitPending()} disabled={busy}>{busy ? (uploadProgress ?? "Mengunggah…") : "Tambahkan ke galeri"}</Button></div>
          <p className="mt-2 text-xs text-muted-foreground">Foto ditambahkan sebagai Draft; terbitkan setelah diperiksa.</p>
        </div>
      )}

      {photos.some((p) => p.status === "draft") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p><strong>{photos.filter((p) => p.status === "draft").length} foto masih Draft</strong> — foto draft tidak tampil di web. Terbitkan bila dokumentasi siap dilihat pengunjung.</p>
          <Button size="sm" disabled={busy} onClick={publishAllDrafts}>{busy ? "Menerbitkan…" : "Terbitkan Semua Draft"}</Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Memuat…</div> : photos.length === 0 ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-muted-foreground">Belum ada foto.</div> : photos.map((p) => (
          <div key={p.id} className="rounded-xl border bg-white p-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted"><Image src={p.src || "/images/gallery.svg"} alt={p.caption || "Foto"} fill sizes="200px" className="object-cover" unoptimized={p.src.startsWith("blob:")} /></div>
            <input value={p.caption} onChange={(e) => setPhotos((arr) => arr.map((x) => x.id === p.id ? { ...x, caption: e.target.value } : x))} onBlur={(e) => update(p.id, { caption: e.target.value })} aria-label="Caption" className="mt-2 w-full rounded border px-2 py-1 text-sm" />
            <div className="mt-2 grid gap-1.5">
              {(() => {
                const norm = normalizeGalleryCategory(p, taxonomy);
                const subs = Array.from(new Set([...getGallerySubCategories(norm.main, taxonomy), ...(norm.sub ? [norm.sub] : []), ...(p.category && p.category !== norm.sub ? [p.category] : [])]));
                return (<>
                  <select value={norm.main} onChange={(e) => update(p.id, { parentCategory: e.target.value, category: getGallerySubCategories(e.target.value, taxonomy)[0] ?? norm.sub })} className="rounded border px-2 py-1 text-xs" aria-label="Kategori Utama">
                    {taxonomy.map((t) => <option key={t.main} value={t.main}>{t.main}</option>)}
                    {!taxonomy.some((t) => t.main === norm.main) && <option value={norm.main}>{norm.main}</option>}
                  </select>
                  <select value={norm.sub || p.category} onChange={(e) => update(p.id, { category: e.target.value, parentCategory: norm.main })} className="rounded border px-2 py-1 text-xs" aria-label="Sub-kategori">
                    {subs.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </>);
              })()}
              <select value={p.albumId ?? ""} onChange={(e) => update(p.id, { albumId: e.target.value || undefined })} className="rounded border px-2 py-1 text-xs" aria-label="Album"><option value="">Tanpa album</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
              <input type="date" value={p.date} onChange={(e) => update(p.id, { date: e.target.value })} className="rounded border px-2 py-1 text-xs" aria-label="Tanggal" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Naikkan urutan" onClick={() => move(p.id, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Turunkan urutan" onClick={() => move(p.id, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
              <Button variant="outline" size="icon" className={`h-7 w-7 ${p.featured ? "bg-orange-soft text-navy-deep" : ""}`} aria-label="Foto unggulan" aria-pressed={p.featured} onClick={() => update(p.id, { featured: !p.featured })}><Star className="h-3.5 w-3.5" /></Button>
              <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Ganti foto" title="Ganti foto" disabled={busy} onClick={() => { setReplaceId(p.id); replaceRef.current?.click(); }}><RefreshCw className="h-3.5 w-3.5" /></Button>
              <select value={p.status} onChange={(e) => update(p.id, { status: e.target.value as GalleryPhoto["status"] })} className="rounded border px-1.5 py-1 text-xs" aria-label="Status publikasi"><option value="draft">Draft</option><option value="published">Terbit</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option></select>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600" aria-label="Hapus" onClick={() => remove(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
