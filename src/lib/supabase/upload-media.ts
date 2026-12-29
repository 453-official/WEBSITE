import { createClient } from "./client";
import { folderForMediaUpload, mirrorToDriveInBackground } from "../drive-taxonomy";

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  /** Ukuran target (byte). Bila hasil masih di atas target, dimensi/kualitas diturunkan bertahap. */
  targetBytes?: number;
}

/**
 * Kompresi gambar sisi klien. Pertama dicoba pada dimensi/kualitas yang diminta
 * (bawaan: maks 1920px, JPEG 0.82). Bila `targetBytes` ditentukan dan hasil masih
 * lebih besar, dimensi dan kualitas diturunkan bertahap (1600→1280→1024px,
 * kualitas 0.7→0.55→0.45) sampai ukuran target tercapai — sehingga foto besar
 * dari HP tetap bisa diunggah, bukan ditolak mentah-mentah.
 */
export async function compressImage(file: File, options: CompressImageOptions = {}): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const maxDimension = options.maxDimension ?? 1920;
  const quality = options.quality ?? 0.82;
  const targetBytes = options.targetBytes ?? Number.POSITIVE_INFINITY;
  try {
    const bmp = await createImageBitmap(file);
    const draw = async (dimension: number, q: number): Promise<File | null> => {
      const scale = Math.min(1, dimension / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", q));
      if (!blob) return null;
      return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
    };

    // Tanpa target khusus: satu kali percobaan seperti perilaku sebelumnya.
    if (!Number.isFinite(targetBytes)) {
      const scale = Math.min(1, maxDimension / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size <= 800 * 1024) { bmp.close(); return file; }
      const out = await draw(maxDimension, quality);
      bmp.close();
      return out && out.size < file.size ? out : file;
    }

    if (file.size <= targetBytes && Math.max(bmp.width, bmp.height) <= maxDimension) { bmp.close(); return file; }
    const attempts: { dimension: number; quality: number }[] = [
      { dimension: maxDimension, quality },
      { dimension: Math.min(maxDimension, 1600), quality: Math.min(quality, 0.7) },
      { dimension: Math.min(maxDimension, 1280), quality: 0.55 },
      { dimension: Math.min(maxDimension, 1024), quality: 0.45 },
    ];
    let best: File | null = null;
    for (const a of attempts) {
      const out = await draw(a.dimension, a.quality);
      if (!out) continue;
      if (!best || out.size < best.size) best = out;
      if (out.size <= targetBytes) break;
    }
    bmp.close();
    return best && best.size < file.size ? best : file;
  } catch { return file; }
}

/**
 * Kompresi khusus lampiran formulir (PPDB/daftar ulang): gambar >4 MB diperkecil
 * bertahap hingga maks 4,8 MB agar selalu lolos batas unggah server (10 MB).
 * Berkas bukan gambar (PDF) dikembalikan apa adanya.
 */
export async function compressAttachmentImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= 4 * 1024 * 1024) return file;
  return compressImage(file, { maxDimension: 1920, quality: 0.82, targetBytes: Math.round(4.8 * 1024 * 1024) });
}

export interface UploadedMedia {
  url: string;
  simulated: boolean;
}

/**
 * Unggah media dari perangkat ke bucket `media`. Gambar dikompresi dulu
 * (compressImage) lalu diukur; bila masih melebihi 10 MB, berkas ditolak
 * dengan pesan berisi nama berkas. Bila Supabase belum dikonfigurasi,
 * kembalikan object URL lokal (simulasi pratinjau) untuk berkas yang lolos batas.
 */
/** Batas video cerita (status 1×24 jam): longgar selama masih tertoleransi (200 MB). */
export const STORY_VIDEO_MAX_BYTES = 200 * 1024 * 1024;

export async function uploadMediaFile(file: File, folder: string): Promise<UploadedMedia> {
  const isVideo = file.type.startsWith("video/");
  const isStoryVideo = folder === "stories" && isVideo;
  if (isStoryVideo && file.size > STORY_VIDEO_MAX_BYTES) {
    throw new Error(`Video cerita "${file.name}" melebihi 200 MB. Perkecil sedikit resolusi/kompresi mana pun yang masih nyaman, lalu unggah kembali.`);
  }
  if (isVideo && !isStoryVideo && file.size > 25 * 1024 * 1024) throw new Error(`Video "${file.name}" melebihi 25 MB.`);

  const sb = createClient();
  if (!sb) {
    // Ukuran diperiksa setelah kompresi di jalur nyata; mode simulasi tetap menolak berkas raksasa.
    if (!isVideo && file.size > 10 * 1024 * 1024) throw new Error(`${file.type.startsWith("image/") ? "Gambar" : "Berkas"} "${file.name}" melebihi 10 MB.`);
    return { url: URL.createObjectURL(file), simulated: true };
  }

  // Gambar dikompresi dulu, BARU diperiksa ukurannya: foto HP 12 MB yang
  // terkompresi menjadi 1 MB harus lolos, bukan ditolak sebelum dicoba.
  const uploadFile = isVideo ? file : await compressImage(file, { targetBytes: Math.round(9.5 * 1024 * 1024) });
  if (!isVideo && uploadFile.size > 10 * 1024 * 1024) {
    throw new Error(`${file.type.startsWith("image/") ? "Gambar" : "Berkas"} "${file.name}" masih melebihi 10 MB setelah kompresi otomatis (${(uploadFile.size / 1024 / 1024).toFixed(1)} MB). Perkecil foto lalu unggah kembali.`);
  }
  const ext = (uploadFile.name.split(".").pop() || (isVideo ? "mp4" : "jpg")).toLowerCase();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await sb.storage.from("media").upload(path, uploadFile, { cacheControl: "3600", upsert: false });
  if (up.error) throw new Error(up.error.message.includes("Bucket not found") ? "Bucket media belum tersedia di Supabase Storage." : `Gagal mengunggah: ${up.error.message}`);
  const { data: pub } = sb.storage.from("media").getPublicUrl(path);
  mirrorToDriveInBackground({
    storagePath: path,
    publicUrl: pub.publicUrl,
    folderPath: folderForMediaUpload(folder, uploadFile.name, new Date().getFullYear()),
    fileName: file.name,
    mimeType: uploadFile.type || undefined
  });
  return { url: pub.publicUrl, simulated: false };
}

export interface BatchUploadFailure<F> {
  file: F;
  message: string;
}

export interface BatchUploadOutcome<F, R> {
  succeeded: { file: F; result: R }[];
  failed: BatchUploadFailure<F>[];
}

/**
 * Unggah banyak berkas SATU-SATU secara berurutan (aman untuk memori HP dan
 * koneksi sekolah yang terbatas). Kegagalan satu berkas dicatat dengan nama
 * berkasnya dan TIDAK menggagalkan berkas lain; fungsi ini tidak melempar
 * galat hanya karena ada berkas yang gagal.
 */
export async function uploadFilesSequentially<F, R>(
  files: readonly F[],
  uploadOne: (file: F) => Promise<R>
): Promise<BatchUploadOutcome<F, R>> {
  const succeeded: { file: F; result: R }[] = [];
  const failed: BatchUploadFailure<F>[] = [];
  for (const file of files) {
    try {
      succeeded.push({ file, result: await uploadOne(file) });
    } catch (e) {
      failed.push({ file, message: e instanceof Error ? e.message : "Gagal mengunggah berkas." });
    }
  }
  return { succeeded, failed };
}

/**
 * Unggah banyak media sekaligus ke bucket `media` lewat {@link uploadMediaFile}.
 * `onUploaded` dipanggil setiap berkas berhasil (boleh langsung menambahkannya
 * ke daftar tampil dengan pembaruan state fungsional), `onProgress` setelah
 * setiap berkas selesai (berhasil atau gagal).
 */
export async function uploadManyMediaFiles(
  files: readonly File[],
  folder: string,
  handlers: {
    onUploaded?: (url: string) => void;
    onProgress?: (settled: number, total: number) => void;
  } = {}
): Promise<BatchUploadOutcome<File, UploadedMedia>> {
  let settled = 0;
  return uploadFilesSequentially(files, async (file) => {
    try {
      const result = await uploadMediaFile(file, folder);
      handlers.onUploaded?.(result.url);
      return result;
    } finally {
      settled += 1;
      handlers.onProgress?.(settled, files.length);
    }
  });
}
