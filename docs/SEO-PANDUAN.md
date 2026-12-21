# Panduan SEO: agar situs ditemukan di mesin pencari

Situs: `https://smp45-3kdp.web.id` · NPSN 20549008
Nama resmi: **SMP Empat Lima 3 Kedungpring** (dikenal juga sebagai SMP 45 3 Kedungpring / SMP453KDP).

Kode sudah menyiapkan: JSON-LD `School/EducationalOrganization` (nama + 12 variasi nama, alamat, NPSN, logo), sitemap `/sitemap.xml`, robots `/robots.txt`, canonical per halaman, dan Open Graph. **Pengindeksan tetap butuh tindakan pemilik dan waktu** (biasanya beberapa minggu).

## 1. Google Search Console (wajib)

1. Buka https://search.google.com/search-console → login dengan akun pemilik (`lordboymobile@gmail.com` atau akun sekolah).
2. **Tambahkan properti** → pilih **Domain** → isi `smp45-3kdp.web.id`.
3. Verifikasi kepemilikan domain lewat DNS (Cloudflare, tempat domain dikelola):
   - Google memberi satu baris **TXT** (`google-site-verification=...`).
   - Di dashboard Cloudflare → domain `smp45-3kdp.web.id` → **DNS → Records → Add record** → Type `TXT`, Name `@`, Content tempel nilai dari Google → Save.
   - Kembali ke Google → **Verify**. (Butuh beberapa menit propagasi.)
   - Alternatif tanpa DNS: properti **URL prefix** `https://smp45-3kdp.web.id/` + verifikasi HTML tag/meta (harus ditempel ke kode) atau file HTML (harus diunggah ke situs) — DNS lebih mudah dan tidak mengubah kode.
4. Setelah terverifikasi: menu **Sitemaps** → isi `sitemap.xml` → Submit.
5. Gunakan **URL Inspection** untuk `https://smp45-3kdp.web.id/` → **Request indexing** sekali; jangan berulang-ulang.

## 2. Bing Webmaster Tools

1. Buka https://www.bing.com/webmasters → login akun Microsoft.
2. **Add site** → `https://smp45-3kdp.web.id`.
3. Bisa **impor langsung dari Google Search Console** (bila sudah terverifikasi), atau verifikasi DNS TXT dengan cara yang sama di Cloudflare.
4. Menu **Sitemaps** → submit `https://smp45-3kdp.web.id/sitemap.xml`.

## 3. Setelah terdaftar (pemantauan)

- Tunggu 1–4 minggu; cek **Performance → Queries** di Search Console untuk kata kunci seperti "smp empat lima 3 kedungpring", "smp 45 3 majenang", "smp 45 3", "website smp453kdp".
- Bila halaman belum terindeks: pastikan robots.txt tidak memblokir (hanya `/admin`), sitemap memuat halaman, dan canonical menunjuk URL yang sama.
- Setiap konten baru (berita, galeri, prestasi) otomatis masuk sitemap.

## 4. Catatan teknis yang sudah beres

- JSON-LD `School` dengan `alternateName` 12 variasi, `address` lengkap (Desa Majenang, Kedungpring, Lamongan, Jawa Timur 62272), `identifier` NPSN 20549008.
- `robots.txt` mengizinkan semua kecuali `/admin`.
- Halaman publik (profil, akademik, program, berita, galeri, prestasi, pengumuman, PPDB, kontak, media sosial, kebijakan privasi, syarat & ketentuan) ada di sitemap; halaman login/portal tidak diindeks.
- Open Graph + Twitter card pada layout utama; canonical per halaman mengikuti path asli.

## 5. Yang tidak boleh dilakukan

- Jangan menumpuk kata kunci di setiap halaman (keyword stuffing) atau menyembunyikan teks.
- Jangan membeli backlink. Kualitas lebih penting: tautan dari situs sekolah/yayasan/dinas.
- Jangan men-submit sitemap atau request indexing berulang setiap hari.
