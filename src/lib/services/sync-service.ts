/**
 * Pusat Sinkronisasi (Super Administrator) — data nyata dari registry
 * `connected_apps` dan catatan pemeriksaan koneksi di `sync_logs`,
 * disajikan oleh `/api/admin/sync`.
 *
 * Batas kemampuan saat ini (jujur): pemeriksaan konektivitas server
 * aplikasi + pencatatan hasil. Penarikan data antaraplikasi belum aktif;
 * halaman lama yang mensimulasikan "sinkron berhasil/gagal" beserta
 * aplikasi contoh placeholder telah dihapus.
 */

export type SyncStatus = "berhasil" | "gagal";

/** Aplikasi dari registry connected_apps (Admin → Aplikasi Terhubung). */
export interface ConnectedApp {
  id: string;
  client_id: string;
  name: string;
  kind: string;
  status: string; // terhubung | nonaktif | segera | lainnya
  url: string;
  lastSyncedAt: string | null;
}

/** Baris catatan pemeriksaan dari tabel sync_logs. */
export interface SyncLog {
  id: string;
  time: string;
  sourceApp: string;
  /** ID registry aplikasi asal catatan (dari respons POST; null untuk baris lama). */
  appId?: string | null;
  dataType: string;
  status: SyncStatus;
  successCount: number;
  failedCount: number;
  message?: string | null;
}
