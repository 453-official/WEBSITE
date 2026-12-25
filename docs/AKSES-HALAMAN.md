# Audit & Pengaturan Akses Halaman Publik/Privat

Tanggal audit: 25 Desember 2026  
Ruang lingkup: WEBSITE portal SMP Empat Lima 3 Kedungpring (Next.js/Supabase).  
Metode: inventaris file-based route, middleware, menu/sitemap/search, route handler API, adapter data, bucket Storage, dan migrasi RLS. Tidak ada konten/halaman/database yang dihapus. Tidak ada deployment destruktif pada pekerjaan ini.

## Ringkasan keputusan

Sumber klasifikasi dibakukan di `src/lib/access-registry.ts`:

- **Publik**: halaman informasi resmi yang boleh dibuka tanpa login dan boleh masuk sitemap bila `indexable`.
- **Privat**: halaman wajib login dengan kewenangan per peran/kategori; URL langsung tetap dijaga middleware + RLS/API, bukan hanya menu.
- **Lampiran**: diklasifikasi terpisah dari halaman induk per bucket + awalan folder.
- **Override Super Administrator**: halaman publik yang ditandai `overridable` dapat dijadikan privat satu per satu dari `/admin/akses-halaman`, dengan konfirmasi, pratinjau, riwayat, dan rollback. Halaman privat bawaan **tidak** dapat dipublikasikan dari panel; pintu login tidak dapat dikunci; dashboard/admin/sistem tidak dapat diturunkan menjadi publik oleh override.

Inventaris saat audit: 132 `page.tsx`, 31 route handler `/api/**`, dan 32 file migrasi termasuk `0032_page_visibility.sql`. Tes inventaris di `src/lib/access-registry.test.ts` gagal bila ada `page.tsx` baru yang belum terklasifikasi.

## Halaman PUBLIK (tanpa login)

### Profil

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Profil Sekolah | `/profil` | Ada |
| Sejarah Sekolah | `/profil/sejarah` | Ada |
| Identitas Sekolah | `/profil/identitas` | Ada |
| Visi dan Misi | `/profil/visi-misi` | Ada |
| Tujuan Sekolah | `/profil/tujuan-pendidikan` | Ada |
| Sambutan Kepala Sekolah | `/profil/sambutan-kepala-sekolah` | Ada |
| Struktur Organisasi | `/profil/struktur-organisasi` | Nama pejabat publik; bukan data kepegawaian lengkap |
| Profil Guru dan Tendik | `/profil/guru` | Hanya nama/peran/mapel/foto. Query publik kini memilih kolom aman eksplisit |
| Fasilitas Sekolah | `/profil/fasilitas` | Hanya fasilitas published |
| Profil Yayasan | tercakup di `/profil/identitas` | **Belum ada rute tersendiri**; nama yayasan tampil pada identitas sekolah |

### Akademik

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Informasi Kurikulum | `/akademik/kurikulum` | Ada |
| Ringkasan KOSP/KSP | `/akademik/kosp` | Ringkasan publik: status, periode, tanggal pengesahan, instansi pengesah, visi/misi/tujuan, landasan, struktur. Nama tim/verifikator/NIP hanya di `/admin/kosp`. Berkas lengkap privat secara default |
| Kalender Pendidikan | `/akademik/kalender-akademik` | Hanya agenda berpenanda publik setelah migrasi 0032 |
| Struktur Kurikulum | `/akademik/kurikulum` | Tercakup dalam tabel struktur/JP per kelas |
| Mata Pelajaran | `/akademik/kurikulum` | Tercakup dalam daftar dan tabel mata pelajaran |
| Informasi Kegiatan Akademik | `/akademik/kegiatan-akademik`, `/akademik/kegiatan-pembelajaran`, `/akademik/literasi-numerasi` | Ada |
| Informasi Umum Ujian | `/akademik/ujian` | Umum saja; kisi-kisi/materi internal ada di portal privat |

### Program

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Program Intrakurikuler | `/program/intrakurikuler` | Ada |
| Program Kokurikuler | `/program/kokurikuler` | Ada |
| Program Ekstrakurikuler | `/program/ekstrakurikuler` | Ada |
| Program Keagamaan | `/program/keagamaan` | Ada |
| Pembinaan Karakter | `/program/pembinaan-karakter` | Ada |
| Kegiatan Sosial | `/program/kegiatan-sosial` | Ada |
| Kesehatan Sekolah | `/program/kesehatan-sekolah` | Ada |
| Program Unggulan | `/program` | Tercakup sebagai ringkasan program sekolah; belum ada rute khusus |

### Berita dan publikasi

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Berita Sekolah | `/berita`, `/berita/[slug]` | Detail hanya `published` |
| Pengumuman Umum | `/pengumuman` | Hanya `published` + penanda publik setelah migrasi 0032 |
| Prestasi Siswa | `/prestasi`, `/prestasi/[slug]` | Hanya `published` |
| Galeri Kegiatan | `/galeri`, `/galeri/[album]` | Hanya album/foto `published` |
| Dokumentasi disetujui | Galeri/media sosial terbit | Mengikuti status publikasi konten |
| Agenda Umum | `/pengumuman`, `/akademik/kalender-akademik` | Agenda internal dipisahkan oleh penanda visibilitas kalender |
| Arsip Berita | `/berita` | Daftar berita terbit berfungsi sebagai arsip |

### PPDB

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Informasi PPDB | `/ppdb` | Ada |
| Persyaratan | `/ppdb` | Seksi persyaratan |
| Jadwal Pendaftaran | `/ppdb` | Kartu jadwal dari pengaturan PPDB/pengumuman |
| Alur Pendaftaran | `/ppdb` | Seksi alur |
| Informasi Biaya dan Ketentuan | `/ppdb` sebagian | **Belum ada seksi biaya eksplisit**; jangan mengarang biaya. Tambahkan konten resmi bila sekolah menetapkannya |
| Formulir Pendaftaran | `/ppdb` | Formulir publik; data penyerahan privat |
| Informasi Kontak PPDB | `/ppdb`, `/kontak` | Ada bila kontak resmi diisi admin |

### Layanan

| Kebutuhan | Rute aktual | Catatan |
|---|---|---|
| Informasi Layanan Sekolah | `/kontak`, `/media-sosial`, halaman publik terkait | Tersebar; belum ada satu indeks layanan khusus |
| Kontak Sekolah | `/kontak` | Ada (form kontak publik; pesan masuk privat) |
| Portal Login | `/login` dan login per area | Selalu dapat dijangkau sebelum autentikasi |
| Panduan Pengguna | — | **Belum ada halaman**. Tautan bantuan saat ini ke kontak/login/akun |

Rute publik lain yang disengaja: beranda `/`, `/kebijakan-privasi`, `/syarat-ketentuan`, utilitas `/maintenance` dan `/offline` (non-indeks), serta formulir `/daftar-ulang` sebagai pintu masuk publik (data dan berkasnya privat).

## Halaman PRIVAT (wajib login + kewenangan)

### Akademik internal & data warga sekolah

| Kelompok | Rute/tabel aktual | Penjagaan |
|---|---|---|
| Jadwal pelajaran per kelas | `/guru/jadwal`, `/siswa/jadwal`, `/admin/jadwal` | Prefix privat + RLS kelas/guru |
| Kisi-kisi & materi internal | `/guru/materi`, materi pada `/siswa/mata-pelajaran` | Halaman privat; **berkas masih di bucket media publik — lihat temuan S1** |
| Hasil penilaian, nilai, rapor, perkembangan | `/guru/nilai`, `/siswa/nilai`, `/wali-kelas/rapor`, `/siswa/dashboard` | RLS per siswa/kelas/staf |
| Data induk & pribadi siswa | `/admin/siswa`, `/wali-kelas/siswa`, `/admin/cermin-siswa` | Admin/wali sesuai RLS; cermin SiKANDA baca-saja dari payload v1 |
| NISN/NIK, alamat, kontak, keluarga/wali | `students`, `ppdb_submissions`, `daftar_ulang_submissions`, lampiran `documents` | Tidak ada halaman publik; PPDB/daftar ulang hanya admin berwenang. Portal tidak menyimpan kolom KK/NIK siswa sebagai data cermin |
| Kepegawaian lengkap | `/admin/guru`, `/admin/penugasan-guru`, `/admin/struktur-organisasi` | Profil publik dibatasi kolom profesional |
| Presensi individual | `/guru/kehadiran`, `/siswa/kehadiran`, dashboard staf, `/api/siswa/monitoring`, `/api/admin/attendance-stats` | Milik sendiri/kelas/staf sesuai peran |

### Administrasi & dokumen internal

Halaman admin berikut berada di bawah `/admin/*` dan hanya untuk administrator, Admin Pengelola terbatas konten, atau kepala sekolah sesuai middleware/RLS: SK/pembagian tugas (berupa data penugasan guru dan dokumen yang dikelola admin), surat/berita acara/RAB/laporan keuangan/program kerja terperinci (belum menjadi modul dokumen tersendiri; bila ditambahkan harus masuk bucket privat dan registry sebagai `documents/program-internal/`), data pendaftar, daftar ulang, pesan kontak, pengguna, kategori, impor, menu, homepage, SEO, SSO, dan pengaturan.

Halaman program publik tetap publik, sedangkan field internal program seperti anggaran/evaluasi/tindak lanjut tidak dirender pada halaman program publik saat ini. Namun baris `programs` yang published masih dapat dibaca kolomnya melalui REST anon bila RLS mengizinkan; ini dicatat sebagai temuan S3.

### Pengumuman internal

- `/guru/pengumuman`, pengumuman pada dashboard siswa/wali/kepala: privat mengikuti portal masing-masing.
- Setelah migrasi 0032, pengumuman mempunyai `visibility` (`public`/`private`) dan `audience` (`semua`/`guru`/`siswa`/`internal`). Hanya `public` yang tampil di `/pengumuman`, pencarian publik, dan sitemap konten terkait.
- Sebelum migrasi dijalankan, semua baris lama diperlakukan publik agar tidak ada konten hilang; admin harus meninjau dan menandai ulang pengumuman internal setelah migrasi.

### Dashboard & sistem

`/admin/*`, `/guru/*`, `/siswa/*`, `/wali-kelas/*`, `/kepala-sekolah/*`, `/akun`, `/pilih-kategori`, dan `/sso/return` bersifat privat. Tendik pada portal diwakili kategori akses ber-`legacy_role` guru/staf dan dashboard guru; kategori SiKANDA tetap diatur di aplikasi SiKANDA.

## Lampiran (klasifikasi terpisah)

| Kelas berkas | Bucket/awalan | Status kebijakan | Penegakan saat ini |
|---|---|---|---|
| Media publikasi, galeri, berita, video, cerita | `media`: `gallery/`, `news-images/`, `news-videos/`, `stories/` | Publik bila konten published | Bucket publik; status konten dijaga aplikasi/RLS tabel |
| Avatar | `media`: `avatars/` | Publik | Bucket publik |
| Materi/kisi internal | `media`: `materials/` | **Privat** | **Belum aman secara teknis: URL publik bucket media (S1)** |
| Pengumpulan siswa | `media`: `submissions/` | **Privat** | **Belum aman secara teknis: URL publik bucket media (S1)** |
| PPDB | `documents`: `ppdb/` | Privat | Bucket privat + signed URL admin |
| Daftar ulang | `documents`: `daftar-ulang/` | Privat | Bucket privat + signed URL admin |
| Impor master | `documents`: `master-import/` | Privat | Super Administrator |
| KOSP lengkap | direncanakan `documents`: `kosp/` | Privat secara default | Halaman ringkasan publik sudah ada; berkas lengkap belum ditempatkan pada bucket privat ini |
| RAB/SK/laporan program internal | direncanakan `documents`: `program-internal/` | Privat | Belum ada modul berkasnya |

## API & database

Route handler area publik yang disengaja terbatas pada formulir/pencarian/registrasi; semua `/api/admin/**` yang sensitif memeriksa sesi dan peran server-side. Pencarian publik kini menyaring pengumuman dan kalender berpenanda privat (dengan fallback aman sebelum migrasi). Sitemap hanya memuat rute registry publik terindeks dan konten published; override privat mengeluarkannya dari sitemap.

RLS lama sudah membatasi siswa pada datanya sendiri, wali/guru pada kelasnya, dan admin pada area admin. Migrasi 0032 menambahkan visibilitas pengumuman/kalender dan membatasi kolom `teachers` yang boleh dibaca anon. Kode juga kini memilih hanya kolom guru profesional yang aman untuk halaman publik.

## Perubahan sistem pada pekerjaan ini

1. Registry pusat `src/lib/access-registry.ts` + tes inventaris seluruh `page.tsx`.
2. Panel Super Administrator `/admin/akses-halaman` dan API `/api/admin/page-access` (401/403, wajib `confirm`, satu perubahan per permintaan, riwayat + rollback, audit log best-effort).
3. Middleware membaca override dari `site_settings.data.pageAccessOverrides` (cache 30 detik) dan mengalihkan pengunjung tanpa login ke `/login?next=...` untuk halaman yang dijadikan privat. Override tidak dapat memublikasikan halaman privat.
4. Sitemap menghormati override visibilitas.
5. Field `visibility` kalender dan `visibility`+`audience` pengumuman pada tipe, adapter, form admin, fungsi publik, dan pencarian publik.
6. Query guru publik dibatasi kolom aman; halaman KOSP publik tidak lagi menampilkan tim/verifikator (dipindah ke `/admin/kosp`).
7. Migrasi `0032_page_visibility.sql` untuk kolom, RLS, indeks, dan hak kolom anon guru. **Migrasi harus dijalankan manual di Supabase SQL Editor setelah kode terdeploy** (atau sebelum menandai konten privat).

## Pengujian

Tes otomatis mencakup:

- klasifikasi seluruh halaman file-based dan contoh publik/privat/pintu masuk,
- pola dinamis dan normalisasi trailing slash/query,
- override publik→privat, kembali ke default, rollback, dan penolakan memublikasikan halaman privat/login,
- route panel: tanpa login 401, bukan Super Administrator 403, tanpa konfirmasi 400, perubahan valid 200, publikasi halaman admin ditolak,
- klasifikasi lampiran terpisah.

Pengujian akun sungguhan untuk delapan kategori (tanpa login, guru, siswa, wali kelas, tendik, kepala sekolah, administrator, Super Administrator) **belum dapat dilakukan dari lingkungan ini karena tidak ada kredensial uji per kategori**. Matriks yang diharapkan untuk uji manual:

| Pengguna | Halaman publik | Halaman privat sesuai kewenangan | URL langsung di luar kewenangan | API/data orang lain |
|---|---|---|---|---|
| Tanpa login | 200 | Redirect login | Redirect login | 401 / RLS kosong |
| Guru/Tendik | 200 | Portal guru/kategori aktif | Ditolak/redirect login | Hanya kelas/mapelnya |
| Siswa/Alumni | 200 | Portal siswa | Ditolak/redirect login | Hanya milik sendiri |
| Wali kelas | 200 | Portal wali | Ditolak/redirect login | Hanya kelas binaan |
| Kepala sekolah | 200 | Portal kepala/admin sesuai aturan | Ditolak bila di luar | Monitoring sesuai RLS |
| Administrator | 200 | `/admin` konten | Ditolak untuk menu sistem | Sesuai admin pengelola |
| Super Administrator | 200 | Seluruh portal/admin | Pratinjau override | Penuh sesuai fitur |

## Temuan keamanan & belum selesai

### S1 — Tinggi: materi dan pengumpulan siswa masih di bucket publik

`materials/` dan `submissions/` berada di bucket `media` yang publik. Siapa pun yang mengetahui URL dapat membuka berkas tanpa login; keamanan hanya bergantung pada nama acak. Ini **belum diperbaiki penuh** pada tahap ini karena memindahkan bucket tanpa signed-URL akan memutus tautan yang sudah tersimpan.

Tindak lanjut wajib sebelum mengklaim lampiran pembelajaran aman:

1. Buat bucket privat khusus (mis. `learning-files`) atau gunakan `documents` dengan awalan user/kelas.
2. Simpan `path` (bukan hanya URL publik) dan hasilkan signed URL berumur pendek setelah memeriksa kepemilikan/kelas pada server/client terautentikasi.
3. Migrasikan objek lama, uji guru/siswa/wali, baru cabut akses publik awalan lama.

### S2 — Sedang: register/check adalah oracle identitas

`POST /api/register/check` membuktikan keberadaan NISN/NUPTK dan mengembalikan nama lengkap serta token bertanda tangan yang payload-nya dapat dibaca (base64url). Rate limit bersifat in-memory per instance (5x/10 menit/IP). Rekomendasi: cocokkan nama yang dimasukkan secara toleran, aktifkan Turnstile, gunakan rate limiter terdistribusi, dan jangan tampilkan nama penuh sebelum pencocokan berhasil.

### S3 — Sedang: kolom internal tetap terbaca sebagai baris published

RLS bersifat per baris, bukan per kolom untuk semua peran. Halaman publik sudah tidak merender field internal program dan query guru publik kini aman untuk anon, tetapi klien terautentikasi masih dapat meminta kolom tabel tertentu langsung ke PostgREST sesuai RLS. Rekomendasi lanjutan: view publik khusus kolom aman untuk `programs` dan pengetatan grant/policy per peran; jangan mengandalkan select aplikasi saja.

### S4 — Sedang: media yatim/draf di bucket publik

Objek pada bucket `media` bersifat publik bila URL diketahui, termasuk objek yang belum terhubung ke konten published. Rekomendasi: bucket privat + signed URL/CDN publik hanya untuk objek yang terhubung ke konten terbit, plus pembersihan objek yatim berkala.

### S5 — Rendah: histori override tersimpan di `site_settings`

`site_settings` memang dapat dibaca publik untuk konfigurasi situs. Histori visibilitas hanya menyimpan rute, waktu, status, dan label generik “Super Administrator” (identitas aktor yang sebenarnya dicatat di `audit_logs`), tetapi tetap terlihat oleh anon. Bila sekolah membutuhkan histori privat penuh, pindahkan ke tabel khusus dengan RLS Super Administrator.

### Belum diklasifikasikan/dibangun

- Halaman **Panduan Pengguna** belum ada.
- Halaman **Profil Yayasan** sebagai rute tersendiri belum ada (tercakup di identitas).
- Seksi **biaya PPDB** belum eksplisit.
- Modul dokumen administrasi (SK/RAB/laporan) belum ada sebagai halaman/bucket tersendiri; klasifikasinya sudah disiapkan sebagai privat.

## Rollback

- Perubahan kode adalah satu rangkaian commit yang dapat di-revert.
- Di panel, setiap perubahan dapat dikembalikan dengan tombol **Pulihkan sebelumnya**; riwayat rollback tetap tercatat.
- Bila migrasi 0032 belum dijalankan, kode tetap berjalan dengan default publik dan menolak penyimpanan penanda privat dengan pesan migrasi.
- Bila rollback setelah migrasi: kembalikan perubahan kode lebih dahulu, lalu bila benar-benar perlu, jalankan SQL terbalik secara manual untuk mengembalikan policy lama. Jangan drop kolom berisi penanda tanpa membuat salinan terlebih dahulu.

## Urutan penerapan yang aman

1. Deploy kode.
2. Jalankan `0032_page_visibility.sql` di Supabase SQL Editor.
3. Tinjau pengumuman/kalender lama dan tandai yang internal sebagai `private` (+ audiens).
4. Uji URL langsung dan pencarian tanpa login.
5. Kerjakan S1 (signed URL lampiran pembelajaran) sebagai tahap terpisah dengan pengujian HP dan akses guru/siswa.
