/** Peran pengguna satu portal (Fase 1 simulasi; RBAC nyata Fase 2 + SSO). */
export type UserRole =
  | "administrator"   // Super Administrator — akses penuh seluruh sistem
  | "admin_pengelola" // Admin — kelola konten, tanpa kelola sistem
  | "kepala_sekolah"  // Kepala Sekolah
  | "wali_kelas"      // Wali Kelas
  | "guru"            // Guru / Tenaga Kependidikan
  | "siswa"           // Siswa
  | "viewer";         // Viewer (tanpa login halaman terpisah)

export const USER_ROLES: { id: UserRole; label: string; description: string; landing: string; group: "admin" | "sekolah" | "siswa" }[] = [
  { id: "administrator", label: "Super Administrator", description: "Pemilik sistem — akses penuh dashboard, pengaturan, dan seluruh konten.", landing: "/admin", group: "admin" },
  { id: "admin_pengelola", label: "Admin", description: "Kelola konten/informasi situs; tanpa kelola sistem.", landing: "/admin", group: "admin" },
  { id: "kepala_sekolah", label: "Kepala Sekolah", description: "Profil, sambutan, monitoring, pengumuman.", landing: "/kepala-sekolah/dashboard", group: "sekolah" },
  { id: "wali_kelas", label: "Wali Kelas", description: "Kelas, siswa, absensi, pengumuman kelas.", landing: "/wali-kelas/dashboard", group: "sekolah" },
  { id: "guru", label: "Guru / Tenaga Kependidikan", description: "Mata pelajaran, materi, tugas, nilai.", landing: "/guru/dashboard", group: "sekolah" },
  { id: "siswa", label: "Siswa", description: "Akun siswa pribadi.", landing: "/siswa/dashboard", group: "siswa" },
];

/**
 * Menu SISTEM yang hanya untuk Super Administrator (mengelola seluruh sistem),
 * disembunyikan dari Admin.
 * Admin = update SELURUH INFORMASI SITUS (semua konten/info), tanpa kelola sistem.
 */
export const ADMIN_SYSTEM_HREFS = [
  "/admin/pengguna",    // manajemen pengguna / hak akses
  "/admin/pengaturan",  // pengaturan website, keamanan, maintenance mode
  "/admin/homepage",    // tampilan beranda publik (administrator utama)
  "/admin/daftar-ulang", // data daftar ulang siswa aktif (administrator)
  "/admin/verifikasi-akun", // persetujuan akun & penetapan kategori (administrator)
  "/admin/impor-data",      // impor CSV data induk calon pengguna (administrator)
  "/admin/struktur-organisasi", // pejabat struktur organisasi (administrator)
  "/admin/kategori-akun",     // master kategori akses akun (administrator)
];

/** Menu konten/informasi situs (diizinkan Admin). */
export const ADMIN_CONTENT_LABEL = "Seluruh informasi situs";

/**
 * Halaman yang boleh diakses Admin Pengelola: HANYA perubahan postingan/konten.
 * Semua pengaturan situs, profil, PPDB, media sosial, menu, homepage, pesan,
 * pendaftar, dan pengguna tetap milik Administrator.
 */
export const ADMIN_PENGELOLA_ALLOWED_HREFS = [
  "/admin",             // dashboard ringkasan
  "/admin/berita",
  "/admin/galeri",
  "/admin/video",
  "/admin/album",
  "/admin/prestasi",
  "/admin/pengumuman",
  "/admin/program",
  "/admin/fasilitas",
  "/admin/guru",
  "/admin/kalender",
  "/admin/statistik",
  "/admin/media-sosial",
];

/** Cek apakah sebuah path admin boleh dibuka Admin Pengelola (hanya konten). */
export function isAdminPengelolaPath(pathname: string): boolean {
  if (pathname === "/admin") return true;
  return ADMIN_PENGELOLA_ALLOWED_HREFS.some((h) => h !== "/admin" && (pathname === h || pathname.startsWith(h + "/")));
}

/** @deprecated diganti filter ADMIN_SYSTEM_HREFS; disimpan kompatibilitas. */
export const ADMIN_PENGELOLA_HREFS = [
  "/admin", "/admin/profil", "/admin/sambutan", "/admin/berita", "/admin/galeri", "/admin/video", "/admin/album", "/admin/prestasi",
  "/admin/pengumuman", "/admin/program", "/admin/guru", "/admin/statistik", "/admin/kalender", "/admin/ppdb", "/admin/media-sosial",
  "/admin/menu", "/admin/homepage", "/admin/seo",
];
