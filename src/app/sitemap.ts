import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getPublishedNews } from "@/lib/data/news-server";
import { getPublishedAchievements, getPublishedGallery } from "@/lib/data/content-server";
import { getPageAccessOverrides } from "@/lib/data/site-server";
import { isIndexablePath } from "@/lib/access-registry";

const STATIC = [
  "", "/profil", "/profil/sejarah", "/profil/identitas", "/profil/visi-misi", "/profil/tujuan-pendidikan", "/profil/sambutan-kepala-sekolah", "/profil/struktur-organisasi", "/profil/guru", "/profil/fasilitas",
  "/akademik", "/akademik/kurikulum", "/akademik/kegiatan-pembelajaran", "/akademik/literasi-numerasi", "/akademik/kalender-akademik", "/akademik/ujian", "/akademik/kegiatan-akademik", "/akademik/kosp",
  "/program", "/program/intrakurikuler", "/program/kokurikuler", "/program/ekstrakurikuler", "/program/keagamaan", "/program/pembinaan-karakter", "/program/kegiatan-sosial", "/program/kesehatan-sekolah",
  "/berita", "/galeri", "/prestasi", "/pengumuman", "/ppdb", "/kontak", "/media-sosial",
  "/kebijakan-privasi", "/syarat-ketentuan",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE.url;
  const overrides = await getPageAccessOverrides().catch(() => ({}));
  const entries: MetadataRoute.Sitemap = STATIC
    .filter((p) => isIndexablePath(p || "/", overrides))
    .map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.7 }));

  // Hanya tautan nyata dari database; tanpa fallback konten contoh agar
  // tidak ada URL mati/slug karangan yang terindeks mesin pencari.
  try {
    const { articles, source } = await getPublishedNews();
    if (source === "supabase" && isIndexablePath("/berita/contoh", overrides)) {
      for (const n of articles) entries.push({ url: `${base}/berita/${n.slug}`, lastModified: n.updatedAt, changeFrequency: "monthly", priority: 0.6 });
    }
  } catch { /* abaikan: entri statis tetap dikirim */ }

  try {
    const { albums, source } = await getPublishedGallery();
    if (source === "supabase" && isIndexablePath("/galeri/contoh", overrides)) {
      for (const a of albums) entries.push({ url: `${base}/galeri/${a.slug}`, changeFrequency: "monthly", priority: 0.5 });
    }
  } catch { /* abaikan */ }

  try {
    const { items, source } = await getPublishedAchievements();
    if (source === "supabase" && isIndexablePath("/prestasi/contoh", overrides)) {
      for (const a of items.filter((x) => x.status === "published")) entries.push({ url: `${base}/prestasi/${a.slug}`, changeFrequency: "monthly", priority: 0.5 });
    }
  } catch { /* abaikan */ }

  return entries;
}
