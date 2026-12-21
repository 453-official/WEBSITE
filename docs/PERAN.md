# Peran & Akses (ringkas)

Sumber kebenaran: `src/types/roles.ts` (portal), `src/middleware.ts` (penjaga rute portal), `src/lib/sso-access.ts` (izin SSO), dan di repo SiKANDA `src/lib/access.ts` (kategori staf). Dokumen ini ringkasan; bila berbeda, kode yang berlaku.

## Portal SMP Empat Lima 3 Kedungpring

| Peran (`profiles.role`) | Dashboard | Akses admin | Catatan |
|---|---|---|---|
| `administrator` (Super Administrator) | `/admin` | Penuh, termasuk menu sistem | Prioritas keamanan tertinggi; bisa melewati mode pemeliharaan; wajib 2FA bila terdaftar |
| `admin_pengelola` (Admin) | `/admin` | Hanya konten/informasi situs (berita, galeri, video, album, prestasi, pengumuman, program, fasilitas, guru, kalender, statistik, media sosial) | Tidak boleh manajemen pengguna/sistem |
| `kepala_sekolah` | `/kepala-sekolah/dashboard` | `/admin` + dashboard pemantauan | Ringkasan sekolah dari data nyata |
| `wali_kelas` | `/wali-kelas/dashboard` | — | Hanya siswa kelas binaannya |
| `guru` | `/guru/dashboard` | — | Kelas/mapel yang diampu |
| `siswa` | `/siswa/dashboard` | — | Hanya data dirinya sendiri (RLS + endpoint monitoring) |
| `viewer` / `alumni` | `/akun` atau dashboard siswa | — | Alumni melihat arsip pribadi terbatas |

Penjagaan: RLS Supabase per baris + middleware per prefix (`/admin`, `/siswa`, `/wali-kelas`, `/kepala-sekolah`, `/guru`). Kategori akses (`access_categories`) dapat memberi akses dashboard tambahan melalui `legacy_role` dan kategori aktif (cookie `smp453_active_category`).

## SiKANDA 45-3 (E-PRESENSI) — staf

Tiga peran besar: `administrator`, `teacher` (staf), `student`. Menu untuk staf ditentukan **kategori aktif** (`staff_category`), bukan sekadar role.

| Kategori staf | Cakupan utama |
|---|---|
| `guru` | Presensi, rekap, Studio Desain |
| `wali_kelas` | Data kelas, presensi, rekap, Studio, kalender |
| `waka_kurikulum` / `waka_kesiswaan` / `wakil_kepala` | Modul akademik/kegiatan sesuai bidang, pemantauan |
| `kepala_sekolah` | Pemantauan seluruh modul + pengaturan |
| `kepala_tu` / `kepala_lab` / `kepala_perpus` | Data induk, SIAS, Studio |
| `operator` | Data induk, pengaturan, Studio |
| `tendik` | SIAS dan Studio |
| `admin` | Seluruh modul operasional dan pengaturan |

## SSO portal → SiKANDA

- Super Administrator selalu boleh.
- Pengguna lain hanya bila kategorinya ada di `allowed_categories` aplikasi (registry `connected_apps`); tanpa daftar itu, hanya staf (guru/tendik/wali/kepala/admin pengelola).
- **Siswa/alumni tidak otomatis** mendapat SSO ke aplikasi operasional.
- Kategori aktif portal ikut diklaim (`primary`) sehingga aplikasi memakai kategori yang sama; peralihan cukup satu tombol (`/api/sso/quick-login`) dan kembali lewat `/sso/return`.
