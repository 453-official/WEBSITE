import { createClient } from "@/lib/supabase/client";
import { isUuid } from "@/lib/data/news-db";
import type { CrudAdapter } from "@/components/admin/admin-kit";
import type { Achievement, Announcement, CalendarEvent, ContentStatus, Facility, GalleryAlbum, GalleryVideo, SchoolProgram, Teacher } from "@/types";

/**
 * Adapter CRUD Supabase untuk modul CMS (admin). Dipakai oleh AdminCrud.
 * Pemetaan camelCase (UI) ↔ snake_case (tabel). Aman dipakai hanya di komponen klien.
 */

type Row = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const bool = (v: unknown): boolean => v === true || v === "true";
const dateOnly = (v: unknown): string => (typeof v === "string" && v ? v.slice(0, 10) : "");
const statusOf = (v: unknown): ContentStatus =>
  v === "draft" || v === "scheduled" || v === "archived" || v === "published" ? v : "draft";

export const normalizeVisibility = (v: unknown): "public" | "private" =>
  ["private", "privat", "internal"].includes(String(v ?? "").trim().toLowerCase()) ? "private" : "public";

export const normalizeAudience = (v: unknown): "semua" | "guru" | "siswa" | "internal" =>
  ["guru", "siswa", "internal"].includes(String(v ?? "").trim().toLowerCase())
    ? (String(v).trim().toLowerCase() as "guru" | "siswa" | "internal")
    : "semua";

const slugify = (s: string): string =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

function client() {
  const sb = createClient();
  if (!sb) throw new Error("Supabase belum dikonfigurasi. Mode simulasi tidak menggunakan adapter ini.");
  return sb;
}

function makeAdapter<T extends { id: string }>(
  table: string,
  order: { column: string; ascending?: boolean },
  fromRow: (row: Row) => T,
  toRow: (item: T) => Row,
): CrudAdapter<T> {
  return {
    label: "Perubahan langsung tersimpan ke database dan tampil di situs setelah diterbitkan.",
    async list() {
      const { data, error } = await client().from(table).select("*").order(order.column, { ascending: order.ascending ?? false });
      if (error) throw new Error(error.message);
      return ((data ?? []) as Row[]).map(fromRow);
    },
    async save(item) {
      const sb = client();
      const row = toRow(item);
      const needsVisibilityColumns = row.visibility === "private" || (typeof row.audience === "string" && row.audience !== "semua");
      const run = async (payload: Row) => isUuid(item.id)
        ? sb.from(table).update(payload).eq("id", item.id).select("*").maybeSingle()
        : sb.from(table).insert(payload).select("*").single();
      let result = await run(row);
      if (result.error && /visibility|audience/.test(result.error.message)) {
        if (needsVisibilityColumns) {
          throw new Error("Kolom visibilitas/audiens belum ada di database. Jalankan migrasi 0032 di Supabase SQL Editor, lalu simpan kembali sebagai privat.");
        }
        const fallback: Row = { ...row };
        delete fallback.visibility;
        delete fallback.audience;
        result = await run(fallback);
      }
      if (result.error) throw new Error(result.error.message);
      if (!result.data) throw new Error("Data tidak ditemukan atau Anda tidak berwenang mengubahnya.");
      return fromRow(result.data as Row);
    },
    async remove(id) {
      if (!isUuid(id)) return;
      const { error } = await client().from(table).delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    async setStatus(id, status) {
      if (!isUuid(id)) return;
      const { error } = await client().from(table).update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
    },
  };
}

/* ---------------------------------- Pengumuman --------------------------------- */

const announcementFromRow = (r: Row): Announcement => ({
  id: str(r.id),
  title: str(r.title),
  visibility: normalizeVisibility(r.visibility),
  audience: normalizeAudience(r.audience),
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

const announcementToRow = (a: Announcement): Row => ({
  title: a.title,
  visibility: normalizeVisibility(a.visibility),
  audience: normalizeAudience(a.audience),
  type: a.type,
  content: a.content,
  priority: Boolean(a.priority),
  starts_at: a.startsAt || null,
  ends_at: a.endsAt || null,
  published_at: a.publishedAt || (a.status === "published" ? new Date().toISOString() : null),
  status: a.status,
});

export const announcementAdapter = makeAdapter<Announcement>("announcements", { column: "published_at" }, announcementFromRow, announcementToRow);

/* ----------------------------------- Prestasi ---------------------------------- */

const achievementFromRow = (r: Row): Achievement => ({
  id: str(r.id),
  slug: str(r.slug),
  title: str(r.title),
  category: str(r.category),
  studentName: str(r.student_name),
  level: str(r.level),
  date: dateOnly(r.date),
  description: str(r.description),
  photo: str(r.photo_url),
  academicYear: str(r.academic_year),
  featured: bool(r.featured),
  status: statusOf(r.status),
  createdAt: dateOnly(r.date),
  updatedAt: dateOnly(r.date),
});

const achievementToRow = (a: Achievement): Row => ({
  slug: a.slug || slugify(a.title) || `prestasi-${Date.now().toString(36)}`,
  title: a.title,
  category: a.category,
  student_name: a.studentName,
  level: a.level,
  date: a.date || null,
  description: a.description,
  photo_url: a.photo || null,
  academic_year: a.academicYear,
  featured: Boolean(a.featured),
  status: a.status,
});

export const achievementAdapter = makeAdapter<Achievement>("achievements", { column: "date" }, achievementFromRow, achievementToRow);

/* ----------------------------------- Program ----------------------------------- */

const programFromRow = (r: Row): SchoolProgram => ({
  id: str(r.id),
  slug: str(r.slug),
  title: str(r.title),
  category: str(r.category),
  summary: str(r.summary),
  content: str(r.content),
  icon: str(r.icon) || undefined,
  schedule: str(r.schedule) || undefined,
  photo: str(r.photo_url) || undefined,
  field: str(r.field) || undefined,
  goal: str(r.goal) || undefined,
  pic: str(r.pic) || undefined,
  targetAudience: str(r.target_audience) || undefined,
  target: str(r.target) || undefined,
  indicator: str(r.indicator) || undefined,
  budget: str(r.budget) || undefined,
  executionStatus: str(r.execution_status) || undefined,
  evaluation: str(r.evaluation) || undefined,
  followUp: str(r.follow_up) || undefined,
  outcome: str(r.outcome) || undefined,
  constraints: str(r.constraints) || undefined,
  documentationUrl: str(r.documentation_url) || undefined,
  academicYear: str(r.academic_year) || undefined,
  status: statusOf(r.status),
  createdAt: "",
  updatedAt: "",
});

const programToRow = (p: SchoolProgram): Row => ({
  slug: p.slug || slugify(p.title) || `program-${Date.now().toString(36)}`,
  title: p.title,
  category: p.category,
  summary: p.summary,
  content: p.content,
  icon: p.icon || null,
  schedule: p.schedule || null,
  photo_url: p.photo || null,
  field: p.field || null,
  goal: p.goal || null,
  pic: p.pic || null,
  target_audience: p.targetAudience || null,
  target: p.target || null,
  indicator: p.indicator || null,
  budget: p.budget || null,
  execution_status: p.executionStatus || null,
  evaluation: p.evaluation || null,
  follow_up: p.followUp || null,
  outcome: p.outcome || null,
  constraints: p.constraints || null,
  documentation_url: p.documentationUrl || null,
  academic_year: p.academicYear || null,
  status: p.status,
});

export const programAdapter = makeAdapter<SchoolProgram>("programs", { column: "title", ascending: true }, programFromRow, programToRow);

/* ------------------------------------- Guru ------------------------------------ */

const teacherFromRow = (r: Row): Teacher => ({
  id: str(r.id),
  name: str(r.name),
  role: str(r.role),
  subject: str(r.subject) || undefined,
  photo: str(r.photo_url),
  nip: str(r.nip) || undefined,
  nuptk: str(r.nuptk) || undefined,
  email: str(r.email) || undefined,
});

const teacherToRow = (t: Teacher): Row => ({
  name: t.name,
  role: t.role,
  subject: t.subject || null,
  nip: t.nip || null,
  nuptk: t.nuptk || null,
  email: t.email || null,
  photo_url: t.photo || null,
});

export const teacherAdapter = makeAdapter<Teacher>("teachers", { column: "order_idx", ascending: true }, teacherFromRow, teacherToRow);

/* ---------------------------------- Kalender ----------------------------------- */

export type CalendarRow = CalendarEvent & { id: string };

const calendarFromRow = (r: Row): CalendarRow => ({
  id: str(r.id),
  title: str(r.title),
  date: dateOnly(r.date),
  endDate: dateOnly(r.end_date) || undefined,
  category: str(r.category),
  visibility: normalizeVisibility(r.visibility),
  description: str(r.description) || undefined,
  color: str(r.color) || undefined,
});

const calendarToRow = (e: CalendarRow): Row => ({
  title: e.title,
  date: e.date || null,
  end_date: e.endDate || null,
  category: e.category || null,
  visibility: normalizeVisibility(e.visibility),
  description: e.description || null,
  color: e.color || null,
});

export const calendarAdapter = makeAdapter<CalendarRow>("calendar_events", { column: "date", ascending: true }, calendarFromRow, calendarToRow);

/* --------------------------- Struktur organisasi ---------------------------- */

export interface OrgPositionRow {
  id: string;
  unit: string;
  officerName?: string;
  periodLabel?: string;
  orderIdx?: number;
  active?: boolean;
}

const orgFromRow = (r: Row): OrgPositionRow => ({
  id: str(r.id),
  unit: str(r.unit),
  officerName: str(r.officer_name) || undefined,
  periodLabel: str(r.period_label) || undefined,
  orderIdx: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
  active: r.active !== false,
});

const orgToRow = (o: OrgPositionRow): Row => ({
  unit: o.unit,
  officer_name: o.officerName?.trim() ? o.officerName.trim() : null,
  period_label: o.periodLabel?.trim() ? o.periodLabel.trim() : null,
  order_idx: Number.isFinite(Number(o.orderIdx)) ? Number(o.orderIdx) : 0,
  active: o.active !== false,
  updated_at: new Date().toISOString(),
});

export const orgAdapter = makeAdapter<OrgPositionRow>("org_positions", { column: "order_idx", ascending: true }, orgFromRow, orgToRow);

/* ------------------------------ Kategori akun ------------------------------ */

export interface AccessCategoryRow {
  id: string;
  code: string;
  label: string;
  description?: string;
  dashboardPath?: string;
  legacyRole: string;
  sortOrder?: number;
  active?: boolean;
}

const accessCategoryFromRow = (r: Row): AccessCategoryRow => ({
  id: str(r.id),
  code: str(r.code),
  label: str(r.label),
  description: str(r.description) || undefined,
  dashboardPath: str(r.dashboard_path) || undefined,
  legacyRole: str(r.legacy_role),
  sortOrder: typeof r.sort_order === "number" ? r.sort_order : Number(r.sort_order ?? 0),
  active: r.active !== false,
});

const accessCategoryToRow = (c: AccessCategoryRow): Row => ({
  code: c.code.trim().toUpperCase(),
  label: c.label.trim(),
  description: c.description?.trim() ? c.description.trim() : null,
  dashboard_path: c.dashboardPath?.trim() ? c.dashboardPath.trim() : null,
  legacy_role: c.legacyRole,
  sort_order: Number.isFinite(Number(c.sortOrder)) ? Number(c.sortOrder) : 0,
  active: c.active !== false,
});

const accessCategoryBase = makeAdapter<AccessCategoryRow>("access_categories", { column: "sort_order", ascending: true }, accessCategoryFromRow, accessCategoryToRow);

/** Adapter kategori akun: status terbit di AdminCrud dipetakan ke kolom `active`. */
export const accessCategoryAdapter = {
  ...accessCategoryBase,
  async setStatus(id: string, status: ContentStatus) {
    const { error } = await client().from("access_categories").update({ active: status === "published" }).eq("id", id);
    if (error) throw new Error(error.message);
  },
};

/* ---------------------------------- Statistik ---------------------------------- */

export interface SchoolStatRow {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  note?: string;
  isOfficial: boolean;
  category?: string;
  orderIdx?: number;
}

const statFromRow = (r: Row): SchoolStatRow => ({
  id: str(r.id),
  label: str(r.label),
  value: typeof r.value === "number" ? r.value : Number(r.value ?? 0),
  suffix: str(r.suffix) || undefined,
  prefix: str(r.prefix) || undefined,
  note: str(r.note) || undefined,
  isOfficial: bool(r.is_official),
  category: str(r.category) || undefined,
  orderIdx: typeof r.order_idx === "number" ? r.order_idx : undefined,
});

const statToRow = (s: SchoolStatRow): Row => ({
  label: s.label,
  value: s.value,
  suffix: s.suffix || null,
  prefix: s.prefix || null,
  note: s.note || null,
  is_official: Boolean(s.isOfficial),
  category: s.category || null,
  order_idx: s.orderIdx ?? 0,
});

export const statAdapter = makeAdapter<SchoolStatRow>("school_stats", { column: "order_idx", ascending: true }, statFromRow, statToRow);

/* ---------------------------------- Fasilitas ---------------------------------- */

const facilityFromRow = (r: Row): Facility => ({
  id: str(r.id),
  name: str(r.name),
  description: str(r.description),
  category: str(r.category) || "Umum",
  photo: str(r.photo_url),
  capacity: str(r.capacity) || undefined,
  status: statusOf(r.status),
  orderIdx: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
});

const facilityToRow = (f: Facility): Row => ({
  name: f.name,
  description: f.description || "",
  category: f.category || "Umum",
  photo_url: f.photo?.trim() ? f.photo : null,
  capacity: f.capacity?.trim() ? f.capacity : null,
  order_idx: Number.isFinite(Number(f.orderIdx)) ? Number(f.orderIdx) : 0,
  status: f.status ?? "draft",
  updated_at: new Date().toISOString(),
});

export const facilityAdapter = makeAdapter<Facility>("facilities", { column: "order_idx", ascending: true }, facilityFromRow, facilityToRow);

/* ----------------------------------- Album ------------------------------------- */

const albumFromRow = (r: Row): GalleryAlbum => ({
  id: str(r.id),
  slug: str(r.slug),
  title: str(r.title),
  category: str(r.category),
  parentCategory: str(r.parent_category) || undefined,
  academicYear: str(r.academic_year),
  cover: str(r.cover_url),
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

const albumToRow = (a: GalleryAlbum): Row => ({
  slug: a.slug || slugify(a.title) || `album-${Date.now().toString(36)}`,
  title: a.title,
  category: a.category,
  parent_category: a.parentCategory || null,
  academic_year: a.academicYear || null,
  cover_url: a.cover || null,
  description: a.description || null,
  date: a.date || null,
  featured: Boolean(a.featured),
  location: a.location || null,
  pic: a.pic || null,
  video_url: a.videoUrl || null,
  tags: a.tags || null,
  status: a.status,
});

export const albumAdapter = makeAdapter<GalleryAlbum>("gallery_albums", { column: "date" }, albumFromRow, albumToRow);

/* ----------------------------------- Video ------------------------------------- */

const videoFromRow = (r: Row): GalleryVideo => ({
  id: str(r.id),
  title: str(r.title),
  description: str(r.description),
  category: str(r.category),
  academicYear: str(r.academic_year),
  type: (str(r.type) as GalleryVideo["type"]) || "youtube",
  url: str(r.url),
  thumbnail: str(r.thumbnail_url),
  date: dateOnly(r.date),
  duration: str(r.duration) || undefined,
  order: typeof r.order_idx === "number" ? r.order_idx : Number(r.order_idx ?? 0),
  status: statusOf(r.status),
  createdAt: "",
  updatedAt: "",
});

const videoToRow = (v: GalleryVideo): Row => ({
  title: v.title,
  description: v.description || null,
  category: v.category || null,
  academic_year: v.academicYear || null,
  type: v.type || "youtube",
  url: v.url || null,
  thumbnail_url: v.thumbnail || null,
  date: v.date || null,
  duration: v.duration || null,
  order_idx: v.order ?? 0,
  status: v.status,
});

export const videoAdapter = makeAdapter<GalleryVideo>("gallery_videos", { column: "order_idx", ascending: true }, videoFromRow, videoToRow);


