/**
 * Helper URL Google Drive untuk media galeri (murni, aman client & server).
 * Berkas Drive disimpan sebagai salinan web terkompresi; situs hanya
 * memuat thumbnail/preview dari Drive agar tetap ringan.
 */

export function driveFileIdFromValue(value: unknown): string | null {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s) return null;
  if (s.startsWith("drive:")) return s.slice("drive:".length) || null;
  const m =
    s.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/) ||
    s.match(/[?&](?:id|usp)=([\w-]{10,})/) ||
    s.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([\w-]{10,})/);
  return m ? m[1] : null;
}

/** ID Drive dari baris galeri: kolom drive_file_id, storage_path "drive:<id>", atau URL Drive. */
export function galleryDriveFileId(row: { drive_file_id?: unknown; storage_path?: unknown; url?: unknown }): string | null {
  const direct = typeof row.drive_file_id === "string" ? row.drive_file_id.trim() : "";
  if (direct) return direct;
  return driveFileIdFromValue(row.storage_path) ?? driveFileIdFromValue(row.url);
}

export function driveThumbnailUrl(fileId: string, width = 1200): string {
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w${width}`;
}

export function drivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

/** SRC foto galeri: thumbnail Drive bila sudah tercermin, selain itu URL lama (Supabase). */
export function galleryPhotoSrc(row: { drive_file_id?: unknown; storage_path?: unknown; url?: unknown }, width = 1200): string {
  const driveId = galleryDriveFileId(row);
  if (driveId) return driveThumbnailUrl(driveId, width);
  return typeof row.url === "string" ? row.url : "";
}
