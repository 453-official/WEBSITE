export type ContentStatus = "draft" | "published" | "scheduled" | "archived";

export interface SeoMeta {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
}

export interface ContentImage {
  src: string;
  caption?: string;
  alt?: string;
}

export interface BaseContent {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: ContentStatus;
  scheduledAt?: string;
  seo?: SeoMeta;
}

export interface NewsArticle extends BaseContent {
  slug: string;
  title: string;
  category: string;
  publishedAt: string;
  author: string;
  summary: string;
  content: string;
  thumbnail: string;
  images: ContentImage[];
  tags: string[];
  relatedIds: string[];
  featured?: boolean;
  academicYear?: string;
  views?: number;
}

export interface GalleryAlbum extends BaseContent {
  slug: string;
  title: string;
  category: string;
  parentCategory?: string;
  academicYear: string;
  cover: string;
  description: string;
  date: string;
  featured?: boolean;
  location?: string;
  pic?: string;
  videoUrl?: string;
  tags?: string;
}

export interface GalleryPhoto extends BaseContent {
  src: string;
  caption: string;
  category: string;
  parentCategory?: string;
  academicYear: string;
  albumId?: string;
  date: string;
  featured: boolean;
  order: number;
  width?: number;
  height?: number;
  // Admin photo-management metadata (simulasi)
  originalName?: string;
  cropRatio?: string;
  compressed?: boolean;
}

export type GalleryVideoType = "youtube" | "tiktok" | "file" | "facebook";

export interface GalleryVideo extends BaseContent {
  title: string;
  description: string;
  category: string;
  academicYear: string;
  type: GalleryVideoType;
  url: string; // embed or file URL
  thumbnail: string;
  date: string;
  duration?: string;
  order: number;
}

export type AchievementCategory =
  | "Prestasi Akademik"
  | "Prestasi Olahraga"
  | "Prestasi Seni"
  | "Prestasi Keagamaan"
  | "Prestasi Ekstrakurikuler"
  | "Prestasi Sekolah";

export interface Achievement extends BaseContent {
  slug: string;
  title: string;
  category: AchievementCategory | string;
  studentName: string; // nama siswa atau tim
  level: string; // tingkat perlombaan
  date: string;
  description: string;
  photo: string;
  academicYear: string;
  featured?: boolean;
}

export type AnnouncementType =
  | "Pengumuman Umum"
  | "Informasi Ujian"
  | "Jadwal Kegiatan"
  | "Informasi PPDB"
  | "Informasi Libur"
  | "Informasi Penting";

export interface Announcement extends BaseContent {
  title: string;
  visibility?: "public" | "private";
  audience?: "semua" | "guru" | "siswa" | "internal";
  type: AnnouncementType | string;
  content: string;
  priority: boolean; // fitur pengumuman prioritas
  startsAt?: string;
  endsAt?: string; // masa berlaku
  publishedAt: string;
}

export type ProgramCategory =
  | "Intrakurikuler"
  | "Kokurikuler"
  | "Ekstrakurikuler"
  | "Kegiatan Keagamaan"
  | "Pembinaan Karakter"
  | "Kegiatan Sosial"
  | "Program Kesehatan Sekolah";

export interface SchoolProgram extends BaseContent {
  slug: string;
  title: string;
  category: ProgramCategory | string;
  summary: string;
  content: string;
  icon?: string;
  schedule?: string;
  photo?: string;
  field?: string;
  goal?: string;
  pic?: string;
  targetAudience?: string;
  target?: string;
  indicator?: string;
  budget?: string;
  executionStatus?: string;
  evaluation?: string;
  followUp?: string;
  outcome?: string;
  constraints?: string;
  documentationUrl?: string;
  academicYear?: string;
}

export interface Teacher {
  id: string;
  name: string;
  role: string; // Guru, Kepala Sekolah, Waka, TU, dll
  subject?: string;
  photo: string;
  nip?: string; // placeholder
  nuptk?: string;
  email?: string;
}

export interface Facility {
  id: string;
  name: string;
  description: string;
  category: string;
  photo: string;
  capacity?: string;
  status?: ContentStatus;
  orderIdx?: number;
}

export interface SocialPlatformInfo {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string | null;
  username: string | null;
  enabled: boolean;
  order: number;
  showFeed: boolean;
  connectionStatus: SocialConnectionStatus;
}

export type SocialPlatform = "facebook" | "instagram" | "youtube" | "tiktok" | "whatsapp" | "lainnya";

export type SocialConnectionStatus =
  | "belum_dikonfigurasi"
  | "menunggu_autentikasi"
  | "terhubung"
  | "gagal_terhubung"
  | "perlu_pembaruan_token";

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  author: string;
  caption: string;
  thumbnail: string;
  url: string;
  publishedAt: string;
  type: "image" | "video";
  likes?: number;
  comments?: number;
  isSimulation: boolean; // data simulasi pengembangan
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // ISO date
  endDate?: string;
  category: string;
  visibility?: "public" | "private";
  description?: string;
  color?: string;
}

export interface SchoolStat {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  note?: string;
  isOfficial: boolean; // false = data contoh/simulasi
  category?: string;
}

export interface NavItem {
  id?: string;
  label: string;
  href: string;
  children?: NavItem[];
  enabled?: boolean;
  order?: number;
  target?: string;
}

export interface PpdbInfo {
  academicYear: string;
  quotaNote: string;
  requirements: string[];
  schedule: { phase: string; start: string; end: string; description?: string }[];
  flow: { step: number; title: string; description: string }[];
  faq: { question: string; answer: string }[];
  registrationUrl: string | null;
  contactNote: string;
}

export interface PpdbSubmission {
  fullName: string;
  nisn: string;
  birthPlace: string;
  birthDate: string;
  gender: string;
  address: string;
  parentName: string;
  parentPhone: string;
  previousSchool: string;
  documents: string[];
}

export interface ContactMessage {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export type AdminRole = "super_admin" | "admin" | "editor" | "viewer";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastLogin?: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  address: string;
  email: string;
  whatsapp: string;
  mapEmbedUrl: string;
  logoText: string;
  seoTitle: string;
  seoDescription: string;
  maintenanceMode: boolean;
}

export interface HomepageSettings {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  ctaPrimaryLabel: string;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: string;
  ctaSecondaryHref: string;
  showStats: boolean;
  showNews: boolean;
  showGallery: boolean;
  showPrograms: boolean;
  showAchievements: boolean;
  showAnnouncements: boolean;
  showSocial: boolean;
  showCalendar: boolean;
  showMap: boolean;
}
