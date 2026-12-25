/**
 * Registry akses halaman & lampiran (publik vs privat).
 *
 * Registry ini adalah sumber kebenaran klasifikasi rute aplikasi. Middleware
 * tetap menegakkan prefix privat secara fail-closed; registry dipakai untuk:
 * 1) audit/tes bahwa setiap halaman file-based sudah terkalsifikasi,
 * 2) override satu-per-satu oleh Super Administrator (halaman publik dapat
 *    dijadikan privat tanpa mengubah kode), lengkap dengan riwayat/rollback.
 *
 * Batasan keamanan yang disengaja:
 * - Halaman privat (dashboard/admin/sistem/akun individual) TIDAK dapat
 *   dipublikasikan dari panel. Statusnya hanya dapat diperketat.
 * - Halaman autentikasi tidak dapat dijadikan privat (harus selalu dapat
 *   dijangkau pengunjung yang belum login).
 * - Lampiran diklasifikasikan terpisah dari halaman induknya. Klasifikasi
 *   lampiran tidak otomatis mengubah bucket Supabase yang sudah publik.
 */

export type PageVisibility = "public" | "private";
export type PageAccessKind = "page" | "attachment";

export interface PageAccessEntry {
  id: string;
  label: string;
  /** Pola rute: path eksak, pola dinamis `[param]`, atau prefix `/*`. */
  route: string;
  group: string;
  kind: PageAccessKind;
  visibility: PageVisibility;
  /** Peran profil yang secara default berhak (informasional; middleware juga mengakui kategori aktif). */
  roles?: readonly string[];
  /** Bolehkah Super Administrator mengubah visibilitas efektifnya dari panel? */
  overridable?: boolean;
  /** Bolehkah masuk sitemap/indeks bila publik? */
  indexable?: boolean;
  notes?: string;
  bucket?: string;
  pathPrefix?: string;
}

export interface AttachmentAccessEntry {
  id: string;
  label: string;
  bucket: string;
  pathPrefix: string;
  visibility: PageVisibility;
  notes: string;
}

export interface PageAccessHistoryEntry {
  id: string;
  routeId: string;
  route: string;
  label: string;
  before: PageVisibility;
  after: PageVisibility;
  at: string;
  actorId?: string;
  actorLabel?: string;
  source: "manual" | "rollback";
  restoredFromId?: string;
}

export interface PageAccessSettings {
  overrides: Record<string, PageVisibility>;
  history: PageAccessHistoryEntry[];
}

export const EMPTY_PAGE_ACCESS_SETTINGS: PageAccessSettings = { overrides: {}, history: [] };

const ALL_AUTHENTICATED_ROLES = [
  "administrator", "admin_pengelola", "kepala_sekolah", "wali_kelas", "guru", "siswa", "alumni", "viewer",
] as const;

const pub = (
  id: string,
  label: string,
  route: string,
  group: string,
  notes?: string,
): PageAccessEntry => ({
  id, label, route, group, kind: "page", visibility: "public", overridable: true, indexable: true, notes,
});

const priv = (
  id: string,
  label: string,
  route: string,
  group: string,
  roles: readonly string[],
  notes?: string,
): PageAccessEntry => ({
  id, label, route, group, kind: "page", visibility: "private", roles, indexable: false, notes,
});

const entryPoint = (
  id: string,
  label: string,
  route: string,
  group = "Autentikasi & utilitas",
  notes?: string,
): PageAccessEntry => ({
  id, label, route, group, kind: "page", visibility: "public", indexable: false, notes,
});

export const PAGE_ACCESS_ENTRIES: readonly PageAccessEntry[] = [
  // --- Pintu masuk autentikasi (selalu publik; urutan sebelum prefix privat) ---
  entryPoint("auth-login", "Login portal", "/login", "Autentikasi & utilitas", "Halaman masuk; data sesudah login tetap privat per peran."),
  entryPoint("auth-login-lupa", "Lupa kata sandi portal", "/login/lupa-password"),
  entryPoint("auth-register", "Pendaftaran akun", "/register", "Autentikasi & utilitas", "Formulir publik; hasil verifikasi dan data akun bersifat privat."),
  entryPoint("auth-reset", "Atur ulang kata sandi", "/reset-password"),
  entryPoint("auth-sso", "Hub SSO", "/sso", "Autentikasi & utilitas", "Daftar aplikasi; penerbitan kode tetap memerlukan sesi & izin aplikasi."),
  entryPoint("auth-admin-login", "Login administrator", "/admin/login"),
  entryPoint("auth-admin-lupa", "Lupa kata sandi admin", "/admin/login/lupa-sandi"),
  entryPoint("auth-guru-login", "Login guru", "/guru/login"),
  entryPoint("auth-wali-login", "Login wali kelas", "/wali-kelas/login"),
  entryPoint("auth-wali-lupa", "Lupa kata sandi wali kelas", "/wali-kelas/login/lupa-password"),
  entryPoint("auth-kepala-login", "Login kepala sekolah", "/kepala-sekolah/login"),
  entryPoint("auth-kepala-lupa", "Lupa kata sandi kepala sekolah", "/kepala-sekolah/login/lupa-password"),
  entryPoint("utilitas-maintenance", "Halaman pemeliharaan", "/maintenance"),
  entryPoint("utilitas-offline", "Halaman offline", "/offline"),

  // --- Privat: tantangan & area wajib login ---
  priv("privat-mfa", "Tantangan 2FA admin", "/admin/mfa-challenge", "Admin & sistem", ["administrator"], "Hanya Super Administrator dengan faktor kedua terdaftar."),
  priv("privat-admin", "Dashboard & administrasi sekolah", "/admin/*", "Admin & sistem", ["administrator", "admin_pengelola", "kepala_sekolah"], "Admin Pengelola dibatasi whitelist konten oleh middleware; menu bukan mekanisme keamanan."),
  priv("privat-akun", "Akun pengguna", "/akun", "Dashboard pengguna", ALL_AUTHENTICATED_ROLES),
  priv("privat-pilih-kategori", "Pilih kategori aktif", "/pilih-kategori", "Dashboard pengguna", ALL_AUTHENTICATED_ROLES),
  priv("privat-sso-return", "Kembali dari SSO", "/sso/return", "Dashboard pengguna", ALL_AUTHENTICATED_ROLES),
  priv("privat-siswa", "Portal siswa", "/siswa/*", "Dashboard pengguna", ["siswa", "alumni"], "Nilai, rapor, tugas, presensi, dan data individual hanya milik siswa yang bersangkutan."),
  priv("privat-guru", "Portal guru & tendik", "/guru/*", "Dashboard pengguna", ["guru"], "Tendik/waka/wali/kepala dapat masuk melalui kategori aktif yang ditetapkan administrator."),
  priv("privat-wali", "Portal wali kelas", "/wali-kelas/*", "Dashboard pengguna", ["wali_kelas"], "Data dibatasi kelas binaan melalui RLS dan layanan portal."),
  priv("privat-kepala", "Portal kepala sekolah", "/kepala-sekolah/*", "Dashboard pengguna", ["kepala_sekolah"]),

  // --- Formulir publik yang datanya privat ---
  { ...entryPoint("publik-daftar-ulang-form", "Formulir daftar ulang", "/daftar-ulang", "Layanan", "Formulir dapat dibuka publik; baris data, orang tua, dan lampiran hanya untuk admin berwenang."), overridable: true, indexable: false },

  // --- PUBLIK: Profil ---
  pub("publik-beranda", "Beranda", "/", "Publik"),
  pub("publik-profil", "Profil Sekolah", "/profil", "Profil"),
  pub("publik-profil-sejarah", "Sejarah Sekolah", "/profil/sejarah", "Profil"),
  pub("publik-profil-identitas", "Identitas Sekolah & Yayasan", "/profil/identitas", "Profil", "Profil yayasan tercakup sebagai nama naungan pada halaman identitas; belum ada rute yayasan tersendiri."),
  pub("publik-profil-visi", "Visi dan Misi", "/profil/visi-misi", "Profil"),
  pub("publik-profil-tujuan", "Tujuan Sekolah", "/profil/tujuan-pendidikan", "Profil"),
  pub("publik-profil-sambutan", "Sambutan Kepala Sekolah", "/profil/sambutan-kepala-sekolah", "Profil"),
  pub("publik-profil-struktur", "Struktur Organisasi", "/profil/struktur-organisasi", "Profil", "Nama pejabat publik; bukan data kepegawaian lengkap."),
  pub("publik-profil-guru", "Guru & Tenaga Kependidikan", "/profil/guru", "Profil", "Hanya informasi profesional (nama, peran, mapel, foto); NIP/NUPTK/email tidak boleh tampil."),
  pub("publik-profil-fasilitas", "Fasilitas Sekolah", "/profil/fasilitas", "Profil"),

  // --- PUBLIK: Akademik ---
  pub("publik-akademik", "Akademik", "/akademik", "Akademik"),
  pub("publik-akademik-kurikulum", "Kurikulum, struktur kurikulum & mata pelajaran", "/akademik/kurikulum", "Akademik", "Struktur JP dan mata pelajaran tercakup pada halaman kurikulum."),
  pub("publik-akademik-kosp", "Ringkasan KOSP/KSP", "/akademik/kosp", "Akademik", "Hanya ringkasan publik (status, periode, visi/misi/tujuan, struktur). Tim/verifikator internal hanya di /admin/kosp; berkas lengkap privat secara default."),
  pub("publik-akademik-kalender", "Kalender Pendidikan", "/akademik/kalender-akademik", "Akademik", "Hanya agenda berpenanda publik; agenda rapat/internal disembunyikan."),
  pub("publik-akademik-pembelajaran", "Kegiatan Pembelajaran", "/akademik/kegiatan-pembelajaran", "Akademik"),
  pub("publik-akademik-literasi", "Literasi & Numerasi", "/akademik/literasi-numerasi", "Akademik"),
  pub("publik-akademik-ujian", "Informasi Umum Ujian", "/akademik/ujian", "Akademik", "Informasi umum saja; kisi-kisi internal berada di portal privat."),
  pub("publik-akademik-kegiatan", "Kegiatan Akademik", "/akademik/kegiatan-akademik", "Akademik"),

  // --- PUBLIK: Program ---
  pub("publik-program", "Program Sekolah & Program Unggulan", "/program", "Program", "Program unggulan tercakup sebagai ringkasan program pada halaman induk."),
  pub("publik-program-intra", "Program Intrakurikuler", "/program/intrakurikuler", "Program"),
  pub("publik-program-kokurikuler", "Program Kokurikuler", "/program/kokurikuler", "Program"),
  pub("publik-program-ekstra", "Program Ekstrakurikuler", "/program/ekstrakurikuler", "Program"),
  pub("publik-program-keagamaan", "Program Keagamaan", "/program/keagamaan", "Program"),
  pub("publik-program-karakter", "Pembinaan Karakter", "/program/pembinaan-karakter", "Program"),
  pub("publik-program-sosial", "Kegiatan Sosial", "/program/kegiatan-sosial", "Program"),
  pub("publik-program-kesehatan", "Kesehatan Sekolah", "/program/kesehatan-sekolah", "Program"),

  // --- PUBLIK: Berita & publikasi ---
  pub("publik-berita", "Berita Sekolah & Arsip Berita", "/berita", "Berita & publikasi"),
  pub("publik-berita-detail", "Detail Berita", "/berita/[slug]", "Berita & publikasi", "Hanya berita berstatus published."),
  pub("publik-galeri", "Galeri Kegiatan", "/galeri", "Berita & publikasi"),
  pub("publik-galeri-detail", "Album Galeri", "/galeri/[album]", "Berita & publikasi", "Hanya album dan foto berstatus published."),
  pub("publik-prestasi", "Prestasi Siswa", "/prestasi", "Berita & publikasi"),
  pub("publik-prestasi-detail", "Detail Prestasi", "/prestasi/[slug]", "Berita & publikasi", "Hanya prestasi berstatus published."),
  pub("publik-pengumuman", "Pengumuman Umum & Agenda Umum", "/pengumuman", "Berita & publikasi", "Hanya pengumuman terbit berpenanda publik; pengumuman internal tidak tampil di sini atau pencarian publik."),

  // --- PUBLIK: PPDB & layanan ---
  pub("publik-ppdb", "Informasi & Formulir PPDB", "/ppdb", "PPDB & layanan", "Persyaratan, jadwal, alur, biaya/ketentuan, formulir, dan kontak berada pada satu halaman publik. Pendaftar, berkas, dan hasil seleksi individual privat."),
  pub("publik-kontak", "Kontak Sekolah", "/kontak", "PPDB & layanan"),
  pub("publik-media-sosial", "Media Sosial", "/media-sosial", "PPDB & layanan"),
  pub("publik-kebijakan-privasi", "Kebijakan Privasi", "/kebijakan-privasi", "PPDB & layanan"),
  pub("publik-syarat", "Syarat & Ketentuan", "/syarat-ketentuan", "PPDB & layanan"),
];

/**
 * Lampiran diklasifikasikan per bucket + awalan folder, tersendiri dari halaman
 * induk. Entri `media/materials` dan `media/submissions` berstatus PRIVAT
 * menurut kebijakan, tetapi secara teknis saat ini masih berada di bucket
 * `media` yang publik — lihat docs/AKSES-HALAMAN.md untuk rencana migrasi
 * signed-URL sebelum policy bucket diperketat.
 */
export const ATTACHMENT_ACCESS_ENTRIES: readonly AttachmentAccessEntry[] = [
  {
    id: "lampiran-media-publikasi",
    label: "Media publikasi (galeri, berita, video, cerita)",
    bucket: "media",
    pathPrefix: "gallery/, news-images/, news-videos/, stories/",
    visibility: "public",
    notes: "Hanya objek yang terhubung ke konten berstatus published yang boleh ditautkan publik.",
  },
  {
    id: "lampiran-avatar",
    label: "Foto profil pengguna",
    bucket: "media",
    pathPrefix: "avatars/",
    visibility: "public",
    notes: "Foto profil yang memang ditampilkan pada profil/akun.",
  },
  {
    id: "lampiran-materi",
    label: "Materi & kisi-kisi internal",
    bucket: "media (perlu migrasi ke bucket privat)",
    pathPrefix: "materials/",
    visibility: "private",
    notes: "Kebijakan: privat per kelas. Teknis: masih URL media publik; wajib dimigrasi ke signed URL sebelum dianggap aman.",
  },
  {
    id: "lampiran-pengumpulan",
    label: "Berkas pengumpulan siswa",
    bucket: "media (perlu migrasi ke bucket privat)",
    pathPrefix: "submissions/",
    visibility: "private",
    notes: "Kebijakan: hanya siswa pemilik, guru pengampu, wali, dan admin. Teknis: masih URL media publik; wajib dimigrasi ke signed URL.",
  },
  {
    id: "lampiran-ppdb",
    label: "Berkas pendaftar PPDB",
    bucket: "documents",
    pathPrefix: "ppdb/",
    visibility: "private",
    notes: "Bucket privat; admin membuka lewat signed URL dari path.",
  },
  {
    id: "lampiran-daftar-ulang",
    label: "Berkas daftar ulang",
    bucket: "documents",
    pathPrefix: "daftar-ulang/",
    visibility: "private",
    notes: "Bucket privat; hanya admin berwenang untuk pendaftar.",
  },
  {
    id: "lampiran-impor-master",
    label: "Arsip impor data induk",
    bucket: "documents",
    pathPrefix: "master-import/",
    visibility: "private",
    notes: "Super Administrator saja.",
  },
  {
    id: "lampiran-kosp-lengkap",
    label: "Berkas KOSP/KSP lengkap",
    bucket: "documents (direncanakan)",
    pathPrefix: "kosp/",
    visibility: "private",
    notes: "Default privat. Boleh dipublikasikan hanya setelah persetujuan kepala sekolah dan pemindahan sadar ke kanal publik.",
  },
  {
    id: "lampiran-program-internal",
    label: "Dokumen program internal (RAB, SK, laporan terperinci)",
    bucket: "documents (direncanakan)",
    pathPrefix: "program-internal/",
    visibility: "private",
    notes: "Halaman program publik; dokumen RAB/SK panitia/laporan pelaksanaan terperinci privat.",
  },
];

export function normalizePathname(pathname: string): string {
  const raw = (pathname || "/").split(/[?#]/)[0] || "/";
  if (raw.length > 1 && raw.endsWith("/")) return raw.replace(/\/+$/, "") || "/";
  return raw;
}

export function matchRoutePattern(pattern: string, pathname: string): boolean {
  const path = normalizePathname(pathname);
  const pat = normalizePathname(pattern);
  if (pat.endsWith("/*")) {
    const base = pat.slice(0, -2) || "/";
    return base === "/" || path === base || path.startsWith(`${base}/`);
  }
  if (pat.includes("[")) {
    const patSegs = pat.split("/").filter(Boolean);
    const pathSegs = path.split("/").filter(Boolean);
    if (patSegs.length !== pathSegs.length) return false;
    return patSegs.every((seg, i) => (seg.startsWith("[") && seg.endsWith("]") ? Boolean(pathSegs[i]) : seg === pathSegs[i]));
  }
  return path === pat;
}

export function findPageAccessEntry(pathname: string): PageAccessEntry | undefined {
  const path = normalizePathname(pathname);
  // Entri eksak/dinamis diperiksa sebelum wildcard agar /admin/login tidak
  // tertelan prefix /admin/* dan /sso/return tidak tertelan halaman hub SSO.
  const exact = PAGE_ACCESS_ENTRIES.find((e) => e.kind === "page" && !e.route.endsWith("/*") && matchRoutePattern(e.route, path));
  if (exact) return exact;
  return PAGE_ACCESS_ENTRIES.find((e) => e.kind === "page" && matchRoutePattern(e.route, path));
}

export function getDefaultVisibility(pathname: string): PageVisibility | undefined {
  return findPageAccessEntry(pathname)?.visibility;
}

export function getEffectiveVisibility(entry: PageAccessEntry, overrides: Record<string, PageVisibility>): PageVisibility {
  return overrides[entry.id] ?? entry.visibility;
}

export function resolveEffectiveVisibility(pathname: string, overrides: Record<string, PageVisibility>): PageVisibility | undefined {
  const entry = findPageAccessEntry(pathname);
  return entry ? getEffectiveVisibility(entry, overrides) : undefined;
}

export function isIndexablePath(pathname: string, overrides: Record<string, PageVisibility> = {}): boolean {
  const entry = findPageAccessEntry(pathname);
  if (!entry || entry.kind !== "page" || !entry.indexable) return false;
  return getEffectiveVisibility(entry, overrides) === "public";
}

export function validateVisibilityChange(entry: PageAccessEntry, next: PageVisibility): string | null {
  if (entry.kind !== "page") return "Klasifikasi lampiran tidak dapat diubah dari panel halaman.";
  if (!entry.overridable) {
    return "Halaman ini dilindungi dan tidak dapat diubah dari panel visibilitas. Perubahan hanya melalui kode/keputusan keamanan."; 
  }
  if (entry.visibility === "private" && next === "public") {
    return "Halaman privat tidak boleh dipublikasikan dari panel ini.";
  }
  return null;
}

export function applyVisibilityChange(
  settings: PageAccessSettings,
  entry: PageAccessEntry,
  next: PageVisibility,
  actor: { actorId?: string; actorLabel?: string },
  at: string,
  historyId: string,
): PageAccessSettings {
  const invalid = validateVisibilityChange(entry, next);
  if (invalid) throw new Error(invalid);
  const before = getEffectiveVisibility(entry, settings.overrides);
  if (before === next) throw new Error(`Halaman "${entry.label}" sudah berstatus ${next === "public" ? "publik" : "privat"}.`);
  const overrides = { ...settings.overrides };
  if (next === entry.visibility) delete overrides[entry.id];
  else overrides[entry.id] = next;
  const historyEntry: PageAccessHistoryEntry = {
    id: historyId,
    routeId: entry.id,
    route: entry.route,
    label: entry.label,
    before,
    after: next,
    at,
    actorId: actor.actorId,
    actorLabel: actor.actorLabel,
    source: "manual",
  };
  return { overrides, history: [historyEntry, ...settings.history].slice(0, 200) };
}

export function restoreVisibilityChange(
  settings: PageAccessSettings,
  historyId: string,
  actor: { actorId?: string; actorLabel?: string },
  at: string,
  newHistoryId: string,
): PageAccessSettings {
  const original = settings.history.find((h) => h.id === historyId);
  if (!original) throw new Error("Riwayat perubahan tidak ditemukan.");
  const entry = PAGE_ACCESS_ENTRIES.find((e) => e.id === original.routeId);
  if (!entry) throw new Error("Halaman pada riwayat sudah tidak terdaftar.");
  const invalid = validateVisibilityChange(entry, original.before);
  if (invalid) throw new Error(invalid);
  const before = getEffectiveVisibility(entry, settings.overrides);
  if (before === original.before) throw new Error("Status halaman sudah sama dengan status yang ingin dipulihkan.");
  const overrides = { ...settings.overrides };
  if (original.before === entry.visibility) delete overrides[entry.id];
  else overrides[entry.id] = original.before;
  const historyEntry: PageAccessHistoryEntry = {
    id: newHistoryId,
    routeId: entry.id,
    route: entry.route,
    label: entry.label,
    before,
    after: original.before,
    at,
    actorId: actor.actorId,
    actorLabel: actor.actorLabel,
    source: "rollback",
    restoredFromId: original.id,
  };
  return { overrides, history: [historyEntry, ...settings.history].slice(0, 200) };
}

const isVisibility = (v: unknown): v is PageVisibility => v === "public" || v === "private";

export function sanitizePageAccessSettings(input: unknown): PageAccessSettings {
  if (!input || typeof input !== "object") return { overrides: {}, history: [] };
  const raw = input as Record<string, unknown>;
  const overrides: Record<string, PageVisibility> = {};
  if (raw.overrides && typeof raw.overrides === "object") {
    for (const [key, value] of Object.entries(raw.overrides as Record<string, unknown>)) {
      const entry = PAGE_ACCESS_ENTRIES.find((e) => e.id === key);
      if (entry?.overridable && isVisibility(value)) overrides[key] = value;
    }
  }
  const history: PageAccessHistoryEntry[] = [];
  if (Array.isArray(raw.history)) {
    for (const item of raw.history.slice(0, 200)) {
      if (!item || typeof item !== "object") continue;
      const h = item as Record<string, unknown>;
      const routeId = typeof h.routeId === "string" ? h.routeId : "";
      const entry = PAGE_ACCESS_ENTRIES.find((e) => e.id === routeId);
      if (!entry) continue;
      if (!isVisibility(h.before) || !isVisibility(h.after)) continue;
      history.push({
        id: typeof h.id === "string" && h.id ? h.id : `${routeId}-${history.length}`,
        routeId,
        route: entry.route,
        label: entry.label,
        before: h.before,
        after: h.after,
        at: typeof h.at === "string" ? h.at : "",
        actorId: typeof h.actorId === "string" ? h.actorId : undefined,
        actorLabel: typeof h.actorLabel === "string" ? h.actorLabel : undefined,
        source: h.source === "rollback" ? "rollback" : "manual",
        restoredFromId: typeof h.restoredFromId === "string" ? h.restoredFromId : undefined,
      });
    }
  }
  return { overrides, history };
}
