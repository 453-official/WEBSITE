import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { galleryPhotoSrc } from "@/lib/drive-url";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/env";
import { MOCK_ACHIEVEMENTS, MOCK_ANNOUNCEMENTS, MOCK_ALBUMS, MOCK_EVENTS, MOCK_FACILITIES, MOCK_PHOTOS, MOCK_VIDEOS } from "@/lib/data/content";
import { GTY_ROSTER } from "@/lib/data/gty";
import type { Achievement, Announcement, CalendarEvent, ContentStatus, Facility, GalleryAlbum, GalleryPhoto, GalleryVideo, SchoolStat, Teacher } from "@/types";
import { GALLERY_TAXONOMY, type GalleryTaxonomyEntry } from "@/lib/site";

type Row = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const bool = (v: unknown): boolean => v === true || v === "true";
const dateOnly = (v: unknown): string => (typeof v === "string" && v ? v.slice(0, 10) : "");
const statusOf = (v: unknown): ContentStatus =>
  v === "draft" || v === "scheduled" || v === "archived" || v === "published" ? v : "draft";

/** Taksonomi galeri dari database (dapat diedit admin); fallback ke konstanta bawaan. */
export async function getGalleryTaxonomy(): Promise<GalleryTaxonomyEntry[]> {
  const sb = anonClient();
  if (!sb) return GALLERY_TAXONOMY;
  const { data, error } = await sb.from("gallery_category_settings").select("data").eq("scope", "global").limit(1);
  if (error || !(data ?? []).length) return GALLERY_TAXONOMY;
  const raw = ((data[0] as Row)?.data as Record<string, unknown> | undefined)?.taxonomy;
  if (!Array.isArray(raw)) return GALLERY_TAXONOMY;
  const parsed: GalleryTaxonomyEntry[] = [];
  for (const item of raw as Record<string, unknown>[]) {
    const main = String(item?.main ?? "").trim();
    const subs = Array.isArray(item?.subs) ? (item.subs as unknown[]).map((x) => String(x).trim()).filter(Boolean) : [];
    if (main) parsed.push({ main, subs: Array.from(new Set(subs)) });
  }
  return parsed.length ? parsed : GALLERY_TAXONOMY;
}

function anonClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

const announcementFromRow = (r: Row): Announcement => ({
  id: str(r.id),
  title: str(r.title),
  visibility: ["private", "privat", "internal"].includes(String(r.visibility ?? "").toLowerCase()) ? "private" : "public",
  type: str(r.type) || "Pengumuman Umum",
  content: str(r.content),
  priority: bool(r.priority),
  startsAt: dateOnly(r.starts_at) || undefined,
  endsAt: dateOnly(r.ends_at) || undefined,
  publishedAt: str(r.published_at),
  status: statusOf(r.status),
  createdAt: str(r.published_at),
  updatedAt: str(r.published_at),
});

const achievementFromRow = (r: Row): Achievement => ({
  id: str(r.id),
  slug: str(r.slug),
  title: str(r.title),
  category: str(r.category),
  studentName: str(r.student_name),
  level: str(r.level),
  date: dateOnly(r.date),
  description: str(r.description),
  photo: str(r.photo_url) || "/images/achievement.svg",
  academicYear: str(r.academic_year),
  featured: bool(r.featured),
  status: statusOf(r.status),
  createdAt: dateOnly(r.date),
  updatedAt: dateOnly(r.date),
});

export interface ContentResult<T> {
  items: T[];
  source: "supabase" | "mock";
}

export async function getPublishedAnnouncements(): Promise<ContentResult<Announcement>> {
  const sb = anonClient();
  if (!sb) return { items: [...MOCK_ANNOUNCEMENTS], source: "mock" };
  const { data, error } = await sb
    .from("announcements")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) return { items: [], source: "supabase" };
  const items = ((data ?? []) as Row[]).map(announcementFromRow).filter((a) => a.visibility !== "private");
  return { items, source: "supabase" };
}

export async function getPublishedAchievements(): Promise<ContentResult<Achievement>> {
  const sb = anonClient();
  if (!sb) return { items: [...MOCK_ACHIEVEMENTS], source: "mock" };
  const { data, error } = await sb
    .from("achievements")
    .select("*")
    .eq("status", "published")
    .order("date", { ascending: false });
  if (error) return { items: [], source: "supabase" };
  return { items: ((data ?? []) as Row[]).map(achievementFromRow), source: "supabase" };
}

export async function getAchievementBySlug(slug: string): Promise<{ item?: Achievement; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (sb) {
    const { data, error } = await sb
      .from("achievements")
      .select("*")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (!error) {
      return data ? { item: achievementFromRow(data as Row), source: "supabase" } : { source: "supabase" };
    }
    return { source: "supabase" };
  }
  return { item: MOCK_ACHIEVEMENTS.find((a) => a.slug === slug), source: "mock" };
}

/** Untuk halaman admin (butuh sesi login; RLS tetap berlaku). */
export async function getAchievementByIdForAdmin(id: string): Promise<Achievement | undefined> {
  const sb = anonClient();
  if (!sb) return MOCK_ACHIEVEMENTS.find((a) => a.id === id);
  const { data, error } = await sb.from("achievements").select("*").eq("id", id).maybeSingle();
  if (error || !data) return undefined;
  return achievementFromRow(data as Row);
}

const teacherFromRow = (r: Row): Teacher => ({
  id: str(r.id),
  name: str(r.name),
  role: str(r.role),
  subject: str(r.subject) || undefined,
  photo: str(r.photo_url) || "/images/profile.svg",
});

const calendarFromRow = (r: Row): CalendarEvent => ({
  id: str(r.id),
  title: str(r.title),
  date: dateOnly(r.date),
  endDate: dateOnly(r.end_date) || undefined,
  category: str(r.category),
  visibility: ["private", "privat", "internal"].includes(String(r.visibility ?? "").toLowerCase()) ? "private" : "public",
  description: str(r.description) || undefined,
  color: str(r.color) || undefined,
});

const statFromRow = (r: Row): SchoolStat => ({
  id: str(r.id),
  label: str(r.label),
  value: typeof r.value === "number" ? r.value : Number(r.value ?? 0),
  suffix: str(r.suffix) || undefined,
  prefix: str(r.prefix) || undefined,
  note: str(r.note) || undefined,
  isOfficial: bool(r.is_official),
  category: str(r.category) || undefined,
});

const albumFromRow = (r: Row): GalleryAlbum => ({
  id: str(r.id),
  slug: str(r.slug),
  title: str(r.title),
  category: str(r.category),
  parentCategory: str(r.parent_category) || undefined,
  academicYear: str(r.academic_year),
  cover: str(r.cover_url) || "/images/gallery.svg",
  description: str(r.description),
  date: dateOnly(r.date),
  featured: bool(r.featured),
  location: str(r.location) || undefined,
  pic: str(r.pic) || undefined,
  videoUrl: str(r.video_url) || undefined,
  tags: str(r.tags) || undefined,
  status: statusOf(r.status),
  createdAt: str(r.created_at),
  updatedAt: str(r.created_at),
});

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
  width: typeof r.width === "number" ? r.width : undefined,
  height: typeof r.height === "number" ? r.height : undefined,
  originalName: str(r.original_name) || undefined,
  cropRatio: str(r.crop_ratio) || undefined,
  compressed: bool(r.compressed),
  status: statusOf(r.status),
  createdAt: str(r.created_at),
  updatedAt: str(r.created_at),
});

const videoFromRow = (r: Row): GalleryVideo => ({
  id: str(r.id),
  title: str(r.title),
  description: str(r.description),
  category: str(r.category),
  academicYear: str(r.academic_year),
  type: (str(r.type) as GalleryVideo["type"]) || "youtube",
  url: str(r.url),
  thumbnail: str(r.thumbnail_url) || "/images/gallery.svg",
  date: dateOnly(r.date),
  duration: str(r.duration) || undefined,
  order: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
  status: statusOf(r.status),
  createdAt: "",
  updatedAt: "",
});

export async function getPublicTeachers(): Promise<ContentResult<Teacher>> {
  const sb = anonClient();
  if (!sb) return { items: [...GTY_ROSTER], source: "mock" };
  const { data, error } = await sb.from("teachers").select("id,name,role,subject,photo_url,is_gty,order_idx").order("order_idx", { ascending: true }).order("name", { ascending: true });
  if (error) return { items: [...GTY_ROSTER], source: "mock" };
  const items = ((data ?? []) as Row[]).map(teacherFromRow);
  // Jangan tampilkan daftar kosong bila DB belum diisi; pakai roster resmi GTY.
  return items.length > 0 ? { items, source: "supabase" } : { items: [...GTY_ROSTER], source: "mock" };
}

export async function getCalendarEvents(): Promise<ContentResult<CalendarEvent>> {
  const sb = anonClient();
  if (!sb) return { items: [...MOCK_EVENTS], source: "mock" };
  const { data, error } = await sb.from("calendar_events").select("*").order("date", { ascending: true });
  if (error) return { items: [], source: "supabase" };
  const items = ((data ?? []) as Row[]).map(calendarFromRow).filter((e) => e.visibility !== "private");
  return { items, source: "supabase" };
}

const facilityFromRow = (r: Row): Facility => ({
  id: str(r.id),
  name: str(r.name),
  description: str(r.description),
  category: str(r.category) || "Umum",
  photo: str(r.photo_url) || "/images/school-building.svg",
  capacity: str(r.capacity) || undefined,
  status: statusOf(r.status),
  orderIdx: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
});

export async function getPublishedFacilities(): Promise<ContentResult<Facility>> {
  const sb = anonClient();
  if (!sb) return { items: [...MOCK_FACILITIES], source: "mock" };
  const { data, error } = await sb
    .from("facilities")
    .select("*")
    .eq("status", "published")
    .order("order_idx", { ascending: true });
  if (error) return { items: [], source: "supabase" };
  return { items: ((data ?? []) as Row[]).map(facilityFromRow), source: "supabase" };
}

export interface OrgPosition {
  unit: string;
  officerName: string;
  periodLabel: string;
}

/** Unit/bidang struktur organisasi dari database (admin → Struktur organisasi).
 *  Mengembalikan [] bila tabel belum ada/kosong — pemakai memakai fallback statis. */
export async function getOrgPositions(): Promise<OrgPosition[]> {
  const sb = anonClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("org_positions")
    .select("unit,officer_name,period_label")
    .eq("active", true)
    .order("order_idx", { ascending: true });
  if (error) return [];
  return ((data ?? []) as Row[])
    .map((r) => ({ unit: str(r.unit).trim(), officerName: str(r.officer_name).trim(), periodLabel: str(r.period_label).trim() }))
    .filter((p) => p.unit);
}

export async function getSchoolStats(): Promise<ContentResult<SchoolStat>> {
  const sb = anonClient();
  if (!sb) return { items: [], source: "mock" };
  const { data, error } = await sb.from("school_stats").select("*").order("order_idx", { ascending: true });
  if (error) return { items: [], source: "supabase" };
  return { items: ((data ?? []) as Row[]).map(statFromRow), source: "supabase" };
}

export async function getPublishedGallery(): Promise<{ albums: GalleryAlbum[]; photos: GalleryPhoto[]; videos: GalleryVideo[]; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { albums: [...MOCK_ALBUMS], photos: MOCK_PHOTOS.filter((p) => p.status === "published"), videos: MOCK_VIDEOS.filter((v) => v.status === "published"), source: "mock" };
  const [a, p, v] = await Promise.all([
    sb.from("gallery_albums").select("*").eq("status", "published").order("date", { ascending: false }),
    sb.from("gallery_photos").select("*").eq("status", "published").order("order_idx", { ascending: true }),
    sb.from("gallery_videos").select("*").eq("status", "published").order("order_idx", { ascending: true }),
  ]);
  if (a.error || p.error || v.error) return { albums: [], photos: [], videos: [], source: "supabase" };
  return {
    albums: ((a.data ?? []) as Row[]).map(albumFromRow),
    photos: ((p.data ?? []) as Row[]).map(photoFromRow),
    videos: ((v.data ?? []) as Row[]).map(videoFromRow),
    source: "supabase",
  };
}

export async function getGalleryAlbumBySlug(slug: string): Promise<{ album?: GalleryAlbum; photos: GalleryPhoto[]; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (sb) {
    const { data: album, error } = await sb.from("gallery_albums").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
    if (!error && album) {
      const { data: photos } = await sb.from("gallery_photos").select("*").eq("album_id", album.id).eq("status", "published").order("order_idx", { ascending: true });
      return { album: albumFromRow(album as Row), photos: ((photos ?? []) as Row[]).map(photoFromRow), source: "supabase" };
    }
    if (!error && !album) return { photos: [], source: "supabase" };
    return { photos: [], source: "supabase" };
  }
  const a = MOCK_ALBUMS.find((x) => x.slug === slug);
  const photos = a ? MOCK_PHOTOS.filter((p) => p.albumId === a.id || p.category === a.category) : [];
  return { album: a, photos, source: "mock" };
}
