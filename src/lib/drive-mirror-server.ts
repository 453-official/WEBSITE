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

/**
 * Tarik hasil cermin yang sudah synced dari E-PRESENSI lalu tandai
 * galeri_photos terkait dengan drive_file_id agar situs menyajikan
 * versinya dari Google Drive. Idempotent; kegagalan tidak melempar error.
 */
export async function syncCompletedGalleryMirrors(): Promise<{ scanned: number; updated: number }> {
  try {
    const ep = createEpresensiAdmin();
    if (!ep) return { scanned: 0, updated: 0 };
    const { createAdminSupabase } = await import("@/lib/supabase/admin");
    const portal = createAdminSupabase();
    if (!portal) return { scanned: 0, updated: 0 };
    const { data: rows, error } = await ep
      .from("drive_mirrors")
      .select("source_path,drive_file_id")
      .eq("source_system", "website-gallery")
      .eq("status", "synced")
      .not("drive_file_id", "is", null)
      .limit(500);
    if (error) return { scanned: 0, updated: 0 };
    let updated = 0;
    for (const row of (rows ?? []) as Array<Record<string, unknown>>) {
      const sourcePath = String(row.source_path ?? "");
      const driveId = String(row.drive_file_id ?? "");
      if (!sourcePath || !driveId) continue;
      const { data: upd } = await portal
        .from("gallery_photos")
        .update({ drive_file_id: driveId })
        .eq("storage_path", sourcePath)
        .or(`drive_file_id.is.null,drive_file_id.neq.${driveId}`)
        .select("id");
      updated += upd?.length ?? 0;
    }
    return { scanned: (rows ?? []).length, updated };
  } catch {
    return { scanned: 0, updated: 0 };
  }
}
