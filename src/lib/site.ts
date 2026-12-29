export const SITE = {
  /** Versi rilis portal; jaga sinkron dengan "version" di package.json. */
  version: "1.0.0",
  name: "SMP EMPAT LIMA 3 KEDUNGPRING",
  shortName: "SMP 45 3 Kedungpring",
  tagline: "Berlandaskan Nilai Religius, Berprestasi, Hidup Sehat & Kompetitif",
  foundation: "Yayasan Pendidikan dan Sosial Al-Ma’arif Nurul Huda Majenang",
  principal: "Drs. H. SAFIUDDIN",
  principalTitle: "Kepala Sekolah",
  visi:
    "Terwujudnya Peserta Didik yang Beriman, Berkarakter, Berprestasi, Berbudaya, dan Berwawasan Lingkungan serta Mampu Menghadapi Tantangan Zaman.",
  misi: [
    "Meningkatkan keimanan dan ketakwaan kepada Tuhan Yang Maha Esa melalui pembiasaan nilai-nilai religius dalam kehidupan sehari-hari.",
    "Menanamkan dan membudayakan karakter mulia berdasarkan nilai-nilai Pancasila, akhlak terpuji, kedisiplinan, kejujuran, tanggung jawab, gotong royong, dan sikap saling menghormati.",
    "Mengembangkan potensi dan kemampuan peserta didik melalui pembelajaran aktif, kreatif, inovatif, efektif, dan menyenangkan.",
    "Mewujudkan lingkungan sekolah yang berbudaya dengan menanamkan kecintaan terhadap budaya bangsa dan kearifan lokal.",
    "Menumbuhkan kesadaran dan kepedulian terhadap lingkungan melalui pembiasaan hidup bersih, sehat, dan menjaga kelestarian lingkungan.",
    "Meningkatkan literasi, numerasi, dan kecakapan digital.",
    "Mempersiapkan peserta didik agar adaptif terhadap perkembangan zaman melalui penguasaan ilmu pengetahuan, teknologi, dan keterampilan hidup.",
    "Membangun kerja sama yang harmonis antara sekolah, orang tua, masyarakat, dan seluruh pemangku kepentingan.",
  ],
  npsnPlaceholder: "NPSN: 20549008",
  npsn: "20549008",
  // Variasi nama yang dipakai masyarakat saat mencari (JSON-LD alternateName,
  // footer, dan metadata). Bukan untuk ditumpuk di setiap paragraf.
  aliases: [
    "SMP Empat Lima 3 Kedungpring",
    "SMP 45 3 Kedungpring",
    "SMP 45 3",
    "SMP 453 Kedungpring",
    "SMP453KDP",
    "SMP 45 3 Majenang",
    "SMP 45 3 Lamongan",
    "SMP Empat Lima Tiga Kedungpring",
    "SMP Empat Lima 3",
    "SMP Empat Lima 3 Majenang",
    "SMP 45-3 Kedungpring",
    "SMP 453 Majenang",
  ],
  address: {
    street: "Jl. Raya Waduk Gondang",
    kelurahan: "Majenang", // Desa Majenang
    kecamatan: "Kedungpring",
    kota: "Lamongan",
    provinsi: "Jawa Timur",
    negara: "Indonesia",
    postalCode: "62272",
  },
  // Kontak resmi (WhatsApp/telepon/email) belum dikonfirmasi — placeholder, tidak mengarang data.
  contact: {
    whatsapp: null as string | null, // format 62xxxxxxxxxx
    phone: null as string | null,
    email: null as string | null,
    note: "Kontak resmi sekolah belum tersedia.",
  },
  // Akun media sosial resmi belum dikonfirmasi — placeholder, tidak mengarang akun.
  social: {
    facebook: null as string | null,
    instagram: null as string | null,
    youtube: null as string | null,
    tiktok: null as string | null,
    whatsapp: null as string | null,
  },
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  description:
    "Website resmi SMP Empat Lima 3 Kedungpring, Lamongan Jawa Timur. Pusat informasi akademik, berita, galeri kegiatan, prestasi, PPDB, dan media komunikasi sekolah di bawah Yayasan Pendidikan dan Sosial Al-Ma'arif Nurul Huda Majenang.",
  levels: ["Kelas VII", "Kelas VIII", "Kelas IX"],
};

export const NAV_ITEMS = [
  { label: "Beranda", href: "/" },
  {
    label: "Profil",
    href: "/profil",
    children: [
      { label: "Sejarah Sekolah", href: "/profil/sejarah" },
      { label: "Identitas Sekolah", href: "/profil/identitas" },
      { label: "Visi dan Misi", href: "/profil/visi-misi" },
      { label: "Tujuan Pendidikan", href: "/profil/tujuan-pendidikan" },
      { label: "Sambutan Kepala Sekolah", href: "/profil/sambutan-kepala-sekolah" },
      { label: "Struktur Organisasi", href: "/profil/struktur-organisasi" },
      { label: "Guru Tetap Yayasan (GTY)", href: "/profil/guru" },
      { label: "Fasilitas Sekolah", href: "/profil/fasilitas" },
    ],
  },
  {
    label: "Akademik",
    href: "/akademik",
    children: [
      { label: "Kurikulum", href: "/akademik/kurikulum" },
      { label: "Kegiatan Pembelajaran", href: "/akademik/kegiatan-pembelajaran" },
      { label: "Literasi & Numerasi", href: "/akademik/literasi-numerasi" },
      { label: "Kalender Akademik", href: "/akademik/kalender-akademik" },
      { label: "Informasi Ujian", href: "/akademik/ujian" },
      { label: "Kegiatan Akademik", href: "/akademik/kegiatan-akademik" },
    ],
  },
  {
    label: "Program",
    href: "/program",
    children: [
      { label: "Intrakurikuler", href: "/program/intrakurikuler" },
      { label: "Kokurikuler", href: "/program/kokurikuler" },
      { label: "Ekstrakurikuler", href: "/program/ekstrakurikuler" },
      { label: "Kegiatan Keagamaan", href: "/program/keagamaan" },
      { label: "Pembinaan Karakter", href: "/program/pembinaan-karakter" },
      { label: "Kegiatan Sosial", href: "/program/kegiatan-sosial" },
      { label: "Program Kesehatan Sekolah", href: "/program/kesehatan-sekolah" },
    ],
  },
  { label: "Berita", href: "/berita" },
  { label: "Galeri", href: "/galeri" },
  { label: "Prestasi", href: "/prestasi" },
  { label: "Pengumuman", href: "/pengumuman" },
  { label: "PPDB", href: "/ppdb" },
  { label: "Kontak", href: "/kontak" },
];

/* Struktur galeri bertingkat: Kategori Utama -> Sub-kategori.
   Kolom database `category` menyimpan sub-kategori; `parent_category` menyimpan kategori utama. */
export const GALLERY_TAXONOMY: { main: string; subs: string[] }[] = [
  {
    main: "Kesiswaan & Kepemimpinan",
    subs: ["MPLS", "LDKS", "Kegiatan OSIS", "Class Meeting & Pentas Seni"],
  },
  {
    main: "Kegiatan Belajar Mengajar (KBM) & Akademik",
    subs: ["Pembelajaran di Kelas", "Kokurikuler", "Asesmen", "Ujian & Tryout", "Praktikum & Literasi"],
  },
  {
    main: "Keagamaan & Pembinaan Karakter",
    subs: ["Kegiatan Keagamaan", "Yasin dan Tahlil", "Sholat Berjamaah", "Peringatan Hari Besar Islam (PHBI)"],
  },
  {
    main: "Kepramukaan, Ekstrakurikuler & Kunjungan",
    subs: ["Pramuka", "Orientasi Pramuka", "Ekstrakurikuler", "Study Tour & Kunjungan Edukasi"],
  },
  {
    main: "Prestasi, Upacara & Sosial",
    subs: ["Prestasi Siswa", "Peringatan Hari Besar Nasional (PHBN)", "Kegiatan Sosial"],
  },
  {
    main: "Guru, Sarpras & Kemitraan",
    subs: [
      "Kegiatan Guru dan Tenaga Kependidikan",
      "Sarana, Prasarana & Lingkungan Sekolah",
      "Rapat & Pertemuan Wali Murid",
      "Kunjungan & Sosialisasi Instansi",
    ],
  },
];

export const GALLERY_MAIN_CATEGORIES: string[] = GALLERY_TAXONOMY.map((t) => t.main);
export const GALLERY_SUBCATEGORIES: string[] = GALLERY_TAXONOMY.flatMap((t) => t.subs);
/** Kompatibilitas: daftar datar seluruh sub-kategori (dipakai pemilih datar lama). */
export const GALLERY_CATEGORIES: string[] = GALLERY_SUBCATEGORIES;

export const GALLERY_OTHER_MAIN = "Lainnya";

/* Nama lama -> nama baru (sub-kategori). */
const LEGACY_SUB_ALIASES: Record<string, string> = {
  "Peringatan Hari Besar Islam": "Peringatan Hari Besar Islam (PHBI)",
  "Peringatan Hari Besar Nasional": "Peringatan Hari Besar Nasional (PHBN)",
};
/* Nama lama kategori utama -> nama baru. */
const LEGACY_MAIN_ALIASES: Record<string, string> = {
  "Kegiatan Belajar Mengajar": "Kegiatan Belajar Mengajar (KBM) & Akademik",
};

export type GalleryTaxonomyEntry = { main: string; subs: string[] };

export function getGallerySubCategories(main: string, taxonomy: GalleryTaxonomyEntry[] = GALLERY_TAXONOMY): string[] {
  return taxonomy.find((t) => t.main === main)?.subs ?? [];
}

export function canonicalGalleryMain(raw: string): string {
  const v = (raw ?? "").trim();
  return LEGACY_MAIN_ALIASES[v] ?? v;
}

export function canonicalGallerySub(raw: string): string {
  const v = (raw ?? "").trim();
  return LEGACY_SUB_ALIASES[v] ?? v;
}

export function findGalleryParent(subRaw: string, taxonomy: GalleryTaxonomyEntry[] = GALLERY_TAXONOMY): string | null {
  const sub = canonicalGallerySub(subRaw);
  return taxonomy.find((t) => t.subs.includes(sub))?.main ?? null;
}

export interface NormalizedGalleryCategory {
  main: string;
  sub: string;
}

/** Normalisasi kategori lama/baru menjadi pasangan (utama, sub). Data lama tetap tampil. */
export function normalizeGalleryCategory(
  input: {
    category?: string | null;
    parentCategory?: string | null;
  },
  taxonomy: GalleryTaxonomyEntry[] = GALLERY_TAXONOMY
): NormalizedGalleryCategory {
  const rawSub = canonicalGallerySub(input?.category ?? "");
  const rawMain = canonicalGalleryMain(input?.parentCategory ?? "");
  const mainNames = taxonomy.map((t) => t.main);
  if (rawMain && (mainNames.includes(rawMain) || !taxonomy.length)) {
    return { main: rawMain, sub: rawSub };
  }
  if (!rawSub) return { main: GALLERY_OTHER_MAIN, sub: "" };
  const asMain = canonicalGalleryMain(rawSub);
  if (mainNames.includes(asMain)) {
    return { main: asMain, sub: "" };
  }
  const parent = findGalleryParent(rawSub, taxonomy);
  if (parent) return { main: parent, sub: rawSub };
  return { main: rawMain || GALLERY_OTHER_MAIN, sub: rawSub };
}

export function galleryCategoryLabel(
  input: {
    category?: string | null;
    parentCategory?: string | null;
  },
  taxonomy: GalleryTaxonomyEntry[] = GALLERY_TAXONOMY
): string {
  const { main, sub } = normalizeGalleryCategory(input, taxonomy);
  if (main === GALLERY_OTHER_MAIN) return sub || main;
  return sub ? `${main} · ${sub}` : main;
}

/* Bidang pelaksana program sekolah (kolom `field` pada program). */
export const PROGRAM_FIELDS = [
  "Bidang Keimanan dan Ketakwaan",
  "Bidang Karakter dan Kedisiplinan",
  "Bidang Akademik dan Prestasi",
  "Bidang Budaya dan Kearifan Lokal",
  "Bidang Lingkungan Hidup dan Kesehatan",
  "Bidang Literasi, Teknologi, dan Keterampilan Masa Depan",
  "Bidang Kemitraan dan Tata Kelola Sekolah",
];

export const PROGRAM_EXECUTION_STATUSES = ["Direncanakan", "Berlangsung", "Selesai", "Arsip"];

export const NEWS_CATEGORIES = [
  "Akademik",
  "Kegiatan Sekolah",
  "Prestasi",
  "Keagamaan",
  "PPDB",
  "Pengumuman",
  "Kegiatan Guru",
  "Inovasi dan Teknologi",
  "Sosial dan Budaya",
  "Olahraga",
  "Seni dan Kreativitas",
  "Ekstrakurikuler",
  "Literasi dan Perpustakaan",
  "Kesehatan dan Lingkungan",
  "Sarana dan Prasarana",
  "Kemitraan dan Kerja Sama",
  "Alumni",
];

/**
 * Samakan kategori bebas dengan kategori bawaan bila hanya berbeda
 * kapitalisasi/spasi, agar filter publik tidak terduplikasi. Kategori
 * kustom baru dipertahankan apa adanya (trim + rapatkan spasi).
 */
export function canonicalNewsCategory(value: unknown): string {
  const raw = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!raw) return "";
  return NEWS_CATEGORIES.find((c) => c.toLowerCase() === raw.toLowerCase()) ?? raw;
}

export const ACHIEVEMENT_CATEGORIES = [
  "Prestasi Akademik",
  "Prestasi Olahraga",
  "Prestasi Seni",
  "Prestasi Keagamaan",
  "Prestasi Ekstrakurikuler",
  "Prestasi Sekolah",
];

export const ANNOUNCEMENT_TYPES = [
  "Pengumuman Umum",
  "Informasi Ujian",
  "Jadwal Kegiatan",
  "Informasi PPDB",
  "Informasi Libur",
  "Informasi Penting",
];
