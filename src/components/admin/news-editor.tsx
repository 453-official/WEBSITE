"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { uploadManyMediaFiles, uploadMediaFile } from "@/lib/supabase/upload-media";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { createMockCollection, uid } from "@/lib/services/mock-store";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isUuid, newsToRow } from "@/lib/data/news-db";
import { NEWS_CATEGORIES, canonicalNewsCategory } from "@/lib/site";
import { MOCK_NEWS } from "@/lib/data/news";
import type { ContentStatus, NewsArticle } from "@/types";

const mockStore = createMockCollection<NewsArticle>("admin.berita", MOCK_NEWS);

const EMPTY: NewsArticle = {
  id: "", slug: "", title: "", category: NEWS_CATEGORIES[0], publishedAt: "", author: "", summary: "", content: "",
  thumbnail: "", images: [], tags: [], relatedIds: [], status: "draft", createdAt: "", updatedAt: "",
};

export function NewsEditor({ article }: { article?: NewsArticle }) {
  const router = useRouter();
  const [f, setF] = useState<NewsArticle>(article ? { ...article } : { ...EMPTY });
  const set = <K extends keyof NewsArticle>(k: K, v: NewsArticle[K]) => setF((x) => ({ ...x, [k]: v }));
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState<string | null>(null);
  const thumbRef = useRef<HTMLInputElement>(null);
  const supportRef = useRef<HTMLInputElement>(null);

  const uploadOne = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setMediaBusy("Mengunggah thumbnail…");
    try {
      const { url } = await uploadMediaFile(file, "news-images");
      set("thumbnail", url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengunggah media.");
    } finally { setMediaBusy(null); }
  };

  // Unggah BANYAK foto pendukung sekaligus, satu-satu berurutan. Berhasil
  // ditambahkan segera lewat pembaruan fungsional (bukan [...f.images] dari
  // closure lama — cara lama menimpa foto-foto sebelumnya sehingga hanya
  // foto terakhir yang tersisa). Satu foto gagal tidak menghentikan yang lain.
  const uploadSupportFiles = async (files: File[]) => {
    if (!files.length) return;
    setError(null);
    setMediaBusy(`Mengunggah foto pendukung… 0/${files.length}`);
    try {
      const { failed } = await uploadManyMediaFiles(files, "news-images", {
        onUploaded: (url) => setF((prev) => ({ ...prev, images: [...prev.images, { src: url, caption: "" }] })),
        onProgress: (settled, total) => setMediaBusy(`Mengunggah foto pendukung… ${settled}/${total}`),
      });
      if (failed.length) {
        setError(`Gagal mengunggah ${failed.length} foto:\n${failed.map((x) => `• ${x.file.name}: ${x.message}`).join("\n")}`);
      }
    } finally { setMediaBusy(null); }
  };

  const save = async (status?: ContentStatus) => {
    const category = canonicalNewsCategory(f.category);
    if (!category) {
      setError("Kategori wajib diisi. Pilih dari saran atau tulis kategori baru.");
      return;
    }
    const next: NewsArticle = {
      ...f,
      category,
      status: status ?? f.status,
      id: f.id || uid("news"),
      createdAt: f.createdAt || new Date().toISOString(),
      slug: f.slug || f.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      publishedAt: (status ?? f.status) === "published" && !f.publishedAt ? new Date().toISOString() : f.publishedAt,
      updatedAt: new Date().toISOString(),
    };
    setError(null);
    setSaved(null);

    const sb = createClient();
    if (sb) {
      setBusy(true);
      try {
        const row = newsToRow(next);
        if (isUuid(f.id)) {
          const { data, error: err } = await sb.from("news").update(row).eq("id", f.id).select("id").maybeSingle();
          if (err) throw err;
          if (!data) throw new Error("Berita tidak ditemukan atau Anda tidak berwenang mengubahnya.");
          next.id = data.id as string;
        } else {
          const { id: _omit, ...insertRow } = row;
          void _omit;
          const { data, error: err } = await sb.from("news").insert(insertRow).select("id").single();
          if (err) throw err;
          next.id = data.id as string;
        }
        setF(next);
        setSaved(status ?? f.status);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal menyimpan ke Supabase.");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mockStore.list().some((n) => n.id === next.id)) mockStore.update(next.id, next); else mockStore.add(next);
    setSaved(status ?? f.status);
  };

  return (
    <Card className="max-w-3xl border bg-white p-5">
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-sm"><span className="font-medium">Judul *</span><input value={f.title} onChange={(e) => set("title", e.target.value)} required className="rounded-lg border px-3 py-2" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Kategori *</span><input list="news-category-options" value={f.category} onChange={(e) => set("category", e.target.value)} onBlur={(e) => set("category", canonicalNewsCategory(e.target.value))} className="rounded-lg border px-3 py-2" placeholder="Pilih saran atau tulis kategori baru" aria-label="Kategori berita" /><datalist id="news-category-options">{NEWS_CATEGORIES.map((c) => <option key={c} value={c} />)}{f.category && !NEWS_CATEGORIES.includes(f.category) ? <option value={f.category} /> : null}</datalist><span className="text-xs text-muted-foreground">Pilih dari saran atau tulis kategori kustom baru — kategori baru otomatis muncul pada filter halaman berita.</span></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Slug</span><input value={f.slug} onChange={(e) => set("slug", e.target.value)} className="rounded-lg border px-3 py-2" placeholder="otomatis dari judul" /></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Penulis</span><input value={f.author} onChange={(e) => set("author", e.target.value)} className="rounded-lg border px-3 py-2" /></label>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Tanggal publikasi</span><input type="date" value={f.publishedAt ? f.publishedAt.slice(0, 10) : ""} onChange={(e) => set("publishedAt", e.target.value)} className="rounded-lg border px-3 py-2" /></label>
          <div className="grid gap-1.5 text-sm">
            <span className="font-medium">Thumbnail (dari perangkat)</span>
            {f.thumbnail && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.thumbnail} alt="Pratinjau thumbnail" className="h-28 w-full rounded-xl border object-cover" />
            )}
            <input ref={thumbRef} type="file" accept="image/*" className="hidden" aria-label="Unggah thumbnail dari perangkat" onChange={(e) => { void uploadOne(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={mediaBusy !== null} onClick={() => thumbRef.current?.click()}>
                {mediaBusy === "Mengunggah thumbnail…" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />} Unggah dari Perangkat
              </Button>
              {f.thumbnail && <Button type="button" variant="ghost" size="sm" onClick={() => set("thumbnail", "")}><Trash2 className="h-4 w-4" aria-hidden /> Hapus</Button>}
            </div>
            <input value={f.thumbnail} onChange={(e) => set("thumbnail", e.target.value)} className="rounded-lg border px-3 py-2 text-xs" placeholder="atau tempel URL gambar…" aria-label="URL thumbnail" />
          </div>
          <label className="grid gap-1.5 text-sm"><span className="font-medium">Tag (pisahkan koma)</span><input value={f.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} className="rounded-lg border px-3 py-2" /></label>
        </div>
        <label className="grid gap-1.5 text-sm"><span className="font-medium">Ringkasan</span><textarea value={f.summary} onChange={(e) => set("summary", e.target.value)} rows={2} className="rounded-lg border px-3 py-2" /></label>
        <div><p className="mb-1.5 text-sm font-medium">Isi artikel</p><RichTextEditor value={f.content} onChange={(html) => set("content", html)} /></div>

        {/* Foto pendukung dari perangkat */}
        <div className="grid gap-2">
          <p className="text-sm font-medium">Foto Pendukung (dari perangkat)</p>
          <input ref={supportRef} type="file" accept="image/*" multiple className="hidden" aria-label="Unggah foto pendukung" onChange={(e) => { const files = e.target.files ? Array.from(e.target.files) : []; e.target.value = ""; void uploadSupportFiles(files); }} />
          <Button type="button" variant="outline" size="sm" disabled={mediaBusy !== null} onClick={() => supportRef.current?.click()} className="w-fit">
            {mediaBusy?.startsWith("Mengunggah foto pendukung") ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />} Tambah Foto Pendukung
          </Button>
          {mediaBusy?.startsWith("Mengunggah foto pendukung") && <p role="status" className="text-sm text-muted-foreground">{mediaBusy}</p>}
          {f.images.length > 0 && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {f.images.map((img, i) => (
                <li key={i} className="rounded-xl border p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.src} alt={img.caption || "Foto pendukung"} className="h-36 w-full rounded-lg object-cover" />
                  <div className="mt-2 flex items-center gap-2">
                    <input value={img.caption ?? ""} onChange={(e) => setF((prev) => ({ ...prev, images: prev.images.map((x, xi) => xi === i ? { ...x, caption: e.target.value } : x) }))} placeholder="Caption foto" className="min-w-0 flex-1 rounded border px-2 py-1 text-xs" aria-label={`Caption foto pendukung ${i + 1}`} />
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-red-600" aria-label="Hapus foto pendukung" onClick={() => setF((prev) => ({ ...prev, images: prev.images.filter((_, xi) => xi !== i) }))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* status */}
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <label className="flex items-center gap-2 text-sm">Status
            <select value={f.status} onChange={(e) => set("status", e.target.value as ContentStatus)} className="rounded-lg border px-2 py-1.5"><option value="draft">Draft</option><option value="published">Terbit</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option></select>
          </label>
          {f.status === "scheduled" && <label className="flex items-center gap-2 text-sm">Jadwal<input type="datetime-local" value={f.scheduledAt ?? ""} onChange={(e) => set("scheduledAt", e.target.value)} className="rounded-lg border px-2 py-1.5" /></label>}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => save("draft")}>Simpan sebagai draft</Button>
          <Button type="button" disabled={busy} onClick={() => save("published")}>Publikasikan</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => save("scheduled")}>Jadwalkan</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => save("archived")}>Arsipkan</Button>
          <Button type="button" variant="ghost" onClick={() => router.push("/admin/berita")}>Batal</Button>
        </div>
        {error && <p role="alert" className="whitespace-pre-line rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {busy && <p className="text-sm text-muted-foreground">Menyimpan…</p>}
        {saved && <p className="text-sm text-emerald-700">Tersimpan{isSupabaseConfigured() ? "" : " (simulasi)"} sebagai {saved}.</p>}
      </div>
    </Card>
  );
}
