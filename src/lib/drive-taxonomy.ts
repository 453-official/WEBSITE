/**
 * Taksonomi folder Google Drive sekolah (cermin dari E-PRESENSI
 * src/lib/driveTaxonomy.ts — ubah di kedua tempat sekaligus).
 */
export function sanitizeDriveSegment(name: string): string {
  const cleaned = name
    .replace(/[/\\]+/g, "-")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[:*?"<>|]/g, "-")
    .trim()
    .replace(/^[.\-]+/, "")
    .slice(0, 120)
    .trim()
    .replace(/^[.\-]+/, "");
  return cleaned || "Umum";
}

export function sanitizeDriveFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  return sanitizeDriveSegment(base.replace(/\s+/g, " "));
}

export function datedDriveFileName(isoDate: string, fileName: string): string {
  const date = isoDate.slice(0, 10);
  const clean = sanitizeDriveFileName(fileName);
  return /^\d{4}-\d{2}-\d{2}/.test(clean) ? clean : `${date} - ${clean}`;
}

const GALLERY_PARENTS = ["Kegiatan", "Prestasi", "Fasilitas", "Ekstrakurikuler", "Pengumuman & Agenda"];

export function galleryFolderFor(parentCategory: string, subCategory: string, year: string): string {
  const parent = GALLERY_PARENTS.includes(parentCategory) ? parentCategory : "Kegiatan";
  const cleanYear = /^\d{4}$/.test(year) ? year : String(new Date().getFullYear());
  const sub = subCategory.trim() ? sanitizeDriveSegment(subCategory) : "";
  const base = `Galeri Website/${parent}/${cleanYear}`;
  return sub && sub !== "Umum" && sub !== parent ? `${base}/${sub}` : base;
}

export function folderForExtension(fileName: string): string {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "Lainnya/PDF";
  if (["xls", "xlsx", "csv"].includes(ext)) return "Lainnya/Excel";
  if (["doc", "docx", "odt", "rtf", "txt"].includes(ext)) return "Lainnya/Dokumen";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return "Lainnya/Gambar";
  if (["mp4", "mov", "webm", "mkv"].includes(ext)) return "Lainnya/Video";
  return "Lainnya/Umum";
}

/** Folder Drive untuk unggahan media website berdasarkan folder bucket sumbernya. */
export function folderForMediaUpload(folder: string, fileName: string, year: number): string {
  if (folder.startsWith("news-images")) return galleryFolderFor("Pengumuman & Agenda", "Berita", String(year));
  if (folder.startsWith("news-videos")) return galleryFolderFor("Pengumuman & Agenda", "Video Berita", String(year));
  if (folder.startsWith("gallery")) return galleryFolderFor("Kegiatan", "", String(year));
  return folderForExtension(fileName);
}

export interface DriveMirrorClientPayload {
  storagePath: string;
  publicUrl?: string;
  parentCategory?: string;
  category?: string;
  academicYear?: string;
  fileName?: string;
  mimeType?: string;
  folderPath?: string;
}

/** Antrekan cermin Drive dari browser admin (fire-and-forget, tidak mengganggu unggahan). */
export function mirrorToDriveInBackground(payload: DriveMirrorClientPayload): void {
  try {
    void fetch("/api/admin/drive-mirror", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(() => undefined);
  } catch {
    // cermin Drive bersifat best-effort
  }
}
