/**
 * Data internal penyusunan KOSP/KSP — SERVER ONLY.
 *
 * Modul ini hanya boleh diimpor oleh Server Component di area admin
 * (`/admin/kosp`). Jangan impor dari Client Component atau halaman publik:
 * nama tim penyusun, verifikator, dan NIP adalah informasi internal dan
 * tidak boleh ikut ter-bundle ke browser. Data sumber tidak dihapus;
 * file ini hanya memisahkan penyajiannya dari modul publik `kosp.ts`.
 */
export const KOSP_INTERNAL = {
  tanggalTetapkan: "09 Juli 2026",
  penanggungJawab: "Drs. H. SAFIUDDIN (Kepala SMP Empat Lima 3)",
  timPenyusun: ["Subandi, S.Pd.", "M. Khasan Bisri, S.Kom.", "Umi Mahmudatun Nisa, S.Pd.", "Nur Syamsiyah, S.Pd."],
  penataLetak: ["M. Khasan Bisri, S.Kom.", "M. Ihsan Noviby Shole"],
  ketuaKomite: "Chintiya Devi S.Pd.",
  pengawas: { nama: "Drs. MANAN, M.Pd.", nip: "196209151984121006", jabatan: "Pengawas Sekolah Utama", instansi: "Dinas Pendidikan Kabupaten Lamongan" },
  pembina: { nama: "Drs. SHODIKIN, M.Pd.", nip: "19661019 198703 1 008", jabatan: "Kepala Bidang SMP / Pembina Utama Muda", instansi: "Dinas Pendidikan Kabupaten Lamongan" },
} as const;

/** Riwayat pemeriksaan/revisi belum dicatat sebagai data terstruktur di sistem. */
export const KOSP_REVIEW_HISTORY: readonly { at: string; actor: string; note: string }[] = [];
export const KOSP_REVISION_NOTES: readonly { at: string; author: string; note: string }[] = [];
