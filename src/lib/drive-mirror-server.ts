import { createEpresensiAdmin } from "@/lib/epesensi-server";
import {
  galleryFolderFor,
  sanitizeDriveFileName,
  sanitizeDriveSegment
} from "@/lib/drive-taxonomy";

/**
 * Antrekan cermin Google Drive di database E-PRESENSI (server-only).
 * Worker Edge Function google-drive di E-PRESENSI yang kemudian mengirim
 * berkasnya ke Drive. Kegagalan di sini tidak boleh menggagalkan unggahan
 * galeri — fungsi ini tidak pernah melempar error.
 */
export async function enqueueGalleryMirror(input: {
  storagePath: string;
  publicUrl?: string;
  parentCategory?: string;
  category?: string;
  academicYear?: string;
  fileName?: string;
  mimeType?: string;
  folderPath?: string;
}): Promise<boolean> {
  try {
    const ep = createEpresensiAdmin();
    if (!ep) return false;
    const folderPath = input.folderPath
      ? input.folderPath.split("/").map(sanitizeDriveSegment).filter(Boolean).join("/")
      : galleryFolderFor(input.parentCategory ?? "", input.category ?? "", input.academicYear ?? "");
    const fileName = sanitizeDriveFileName(
      input.fileName || input.storagePath.split("/").pop() || "media"
    );
    const { error } = await ep.from("drive_mirrors").insert({
      source_system: "website-gallery",
      source_bucket: "media",
      source_path: input.storagePath,
      source_url: input.publicUrl ?? null,
      folder_path: folderPath,
      file_name: fileName,
      mime_type: input.mimeType ?? null,
      status: "pending"
    });
    if (error) {
      // Baris yang sama mungkin sudah antre (unik per sumber) — anggap berhasil.
      return /duplicate|unique/i.test(error.message);
    }
    return true;
  } catch {
    return false;
  }
}
