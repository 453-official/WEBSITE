/**
 * KURIKULUM OPERASIONAL SATUAN PENDIDIKAN (KOSP/KSP)
 * SMP Empat Lima 3 Kedungpring — Tahun Pelajaran 2026/2027
 * Sumber: dokumen resmi "KSP KOSP SMP 2026-2027 27 Agustus.docx"
 *
 */
export const KOSP = {
  title: "Kurikulum Operasional Satuan Pendidikan (KOSP)",
  shortTitle: "KOSP / KSP",
  academicYear: "2026/2027",
  nisp: "69786845",
  npsn: "20549008",
  // Status & pengesahan untuk publik (tanpa nama/NIP petugas internal).
  status: "Disahkan",
  tanggalPenetapan: "13 Juli 2026",
  tanggalPengesahan: "13 Juli 2026",
  pengesahInstansi: "Dinas Pendidikan Kabupaten Lamongan",
  // Visi resmi dari dokumen KOSP TP2026/2027 (lihat juga visi sekolah yang disetujui).
  visiKosp:
    "Menjadi sekolah yang membentuk generasi berkarakter religius Ahlussunnah wal Jama'ah, unggul dalam literasi dan nalar kritis, serta berwawasan lingkungan dan kompetitif.",
  motto: "RELIGIUS DALAM KARAKTER, UNGGUL DALAM PRESTASI",
  mottoPenutup: "Religius dalam Karakter, Unggul dalam Literasi, dan Bernalar Kritis dalam Prestasi",
  fase: "Fase D",
  sistemKurikulum: "Kurikulum Merdeka",
  hariMasuk: "Lima hari sekolah",
  landasan: ["Standar Nasional Pendidikan", "Kurikulum Merdeka", "Pengimplementasian Profil Pelajar Pancasila", "Nilai Rahmatan Lil Alamin", "Ahlussunnah wal Jama'ah"],
};

// Misi resmi (KOSP TP2026/2027)
export const MISI_KOSP = [
  "Menanamkan dan membiasakan nilai-nilai religius dalam setiap kegiatan sekolah.",
  "Meningkatkan prestasi akademik dan non-akademik melalui pembelajaran dan kegiatan ekstrakurikuler yang terarah.",
  "Membudayakan hidup sehat serta menumbuhkan semangat kompetitif yang positif di kalangan peserta didik.",
  "Strategi Karakter: Menyelenggarakan pembiasaan ibadah (Ngaji, Yasin, Tahlil) dan pengembangan diri yang berlandaskan nilai religius.",
  "Strategi Literasi: Mengintegrasikan budaya literasi teks informasi dan numerasi dalam setiap pembelajaran di kelas.",
  "Strategi Nalar Kritis: Menerapkan pembelajaran interaktif dan berbasis projek (P5RA) untuk melatih peserta didik memecahkan masalah secara logis.",
  "Strategi Kompetitif: Mengembangkan bakat minat melalui ekstrakurikuler terarah dan penguasaan teknologi.",
];

// Tujuan resmi (KOSP TP2026/2027)
export const TUJUAN_KOSP = [
  { label: "Dampak Religius", text: "Murid mampu menjalankan ibadah harian secara mandiri dan mengamalkan nilai-nilai moderasi beragama dalam kehidupan sosial (terukur melalui jurnal harian)." },
  { label: "Dampak Akademik", text: "Murid mencapai target kompetensi literasi dan numerasi minimal di atas kompetensi minimum pada Asesmen Nasional." },
  { label: "Dampak Karakter", text: "Murid mampu menyampaikan gagasan secara logis dan menyelesaikannya melalui tahapan berpikir kritis (terukur melalui produk projek P5RA)." },
  { label: "Dampak Kompetensi", text: "Murid meraih prestasi akademik/non-akademik minimal di tingkat kabupaten." },
];

export interface CurriculumRow { mapel: string; intra: number | null; p5: number | null; total: number | null; }

const row = (mapel: string, intra: number | null, p5: number | null, total: number | null): CurriculumRow => ({ mapel, intra, p5, total });

// Struktur kurikulum resmi per kelas (alokasi JP), KOSP TP2026/2027
export const KURIKULUM_VII: CurriculumRow[] = [
  row("Al-Quran Hadis", 72, null, 72), row("Akidah Akhlak", 72, null, 72), row("Fikih", 72, null, 72), row("SKI", 72, null, 72),
  row("Bahasa Arab", 36, null, 36), row("Ke-NU-an", 72, null, 72), row("Pendidikan Pancasila", 72, 36, 108), row("Bahasa Indonesia", 180, 36, 216),
  row("Matematika", 144, null, 144), row("IPA", 144, null, 144), row("IPS", 108, 36, 144), row("Bahasa Inggris", 108, null, 108), row("PJOK", 72, 36, 108),
  row("Informatika", 72, 36, 108), row("Seni dan Budaya (Seni Rupa)", 72, 36, 108),
];
export const KURIKULUM_VIII: CurriculumRow[] = [
  row("Al-Quran Hadis", 72, null, 72), row("Akidah Akhlak", 72, null, 72), row("Fikih", 72, null, 72), row("SKI", 72, null, 72),
  row("Bahasa Arab", 36, null, 36), row("Ke-NU-an", 72, null, 72), row("Pendidikan Pancasila", 72, null, 72), row("Bahasa Indonesia", 180, 36, 216),
  row("Matematika", 144, 36, 180), row("IPA", 144, 36, 180), row("IPS", 108, null, 108), row("Bahasa Inggris", 108, 36, 144), row("PJOK", 72, 36, 108),
  row("Informatika", 72, null, 72), row("Seni dan Budaya (Seni Rupa)", 72, 36, 108),
];
export const KURIKULUM_IX: CurriculumRow[] = [
  row("Al-Quran Hadis", 64, null, 64), row("Akidah Akhlak", 64, null, 64), row("Fikih", 64, null, 64), row("SKI", 64, null, 64),
  row("Bahasa Arab", 32, null, 32), row("Ke-NU-an", 64, null, 64), row("Pendidikan Pancasila", 64, 32, 96), row("Bahasa Indonesia", 160, null, 160),
  row("Matematika", 128, 32, 160), row("IPA", 128, 32, 160), row("IPS", 96, 32, 128), row("Bahasa Inggris", 96, 32, 128), row("PJOK", 64, null, 64),
  row("Informatika", 64, 32, 96), row("Seni dan Budaya (Seni Rupa)", 64, null, 64),
];
export const MUATAN_LOKAL = "Bahasa Jawa";
export const MUATAN_LOKAL_JP: Record<string, number> = { VII: 36, VIII: 36, IX: 32 };

export const MAPEL = [
  "Al-Quran Hadis", "Akidah Akhlak", "Fikih", "Sejarah Kebudayaan Islam (SKI)", "Bahasa Arab", "Ke-NU-an", "Pendidikan Pancasila",
  "Bahasa Indonesia", "Matematika", "Ilmu Pengetahuan Alam (IPA)", "Ilmu Pengetahuan Sosial (IPS)", "Bahasa Inggris", "PJOK", "Informatika", "Seni Rupa", "Bahasa Jawa (muatan lokal)",
];

export const P5_TEMA = [
  { kelas: "VII & VIII", tema: "Kearifan Lokal", topik: "Inovasi Pengolahan Bahan Makanan Tradisional (Ubi Kayu)", dimensi: "Kreatif, Bernalar Kritis, Beriman/Bertakwa", alokasi: "72 JP (Semester 1)" },
  { kelas: "VII & VIII", tema: "Bangunlah Jiwa dan Raganya", topik: "Stop Bullying Campaign (Kampanye Anti Perundungan Berbasis Data Bukti)", dimensi: "Bernalar Kritis, Mandiri, Beriman/Bertakwa", alokasi: "72 JP (Semester 1)" },
  { kelas: "VII & VIII", tema: "Suara Demokrasi", topik: "Pembuatan Majalah Dinding (Mading) Jurnalistik", dimensi: "Bernalar Kritis, Berkebinekaan Global", alokasi: "72 JP (Semester 2)" },
  { kelas: "IX", tema: "Kewirausahaan / Gaya Hidup Berkelanjutan", topik: "Disesuaikan dengan Modul Fase D Kelas IX", dimensi: "Mandiri, Bernalar Kritis", alokasi: "192 JP / Tahun" },
];

export const EKSTRAKURIKULER = [
  { no: 1, nama: "Ngaji (BTQ), Yasin & Tahlil", status: "Wajib", dimensi: "Beriman, Bertaqwa kepada Tuhan YME, Berakhlak Mulia", koordinator: "Drs. H. Safiuddin, Tanfidzul Fadhilah Zahid, M. Khasan Bisri S.Kom., Achmad Alwi Masyhuri S.Pd." },
  { no: 2, nama: "Kepramukaan", status: "Wajib", dimensi: "Mandiri, Gotong Royong, Bernalar Kritis", koordinator: "Achmad Alwi Masyhuri, S.Pd." },
  { no: 3, nama: "Rebana (Al-Banjari)", status: "Pilihan", dimensi: "Kreatif, Berkebinekaan Global", koordinator: "Nur Kholifatun Nisa, S.Pd." },
  { no: 4, nama: "Drumband", status: "Pilihan", dimensi: "Gotong Royong, Kreatif", koordinator: "Achmad Alwi Masyhuri, S.Pd. & Ahmad Rofiq Wijaya, S.Pd." },
  { no: 5, nama: "Menjahit", status: "Pilihan", dimensi: "Mandiri, Kreatif", koordinator: "Dra. Hj. Nihayah Amanati" },
  { no: 6, nama: "Tataboga", status: "Pilihan", dimensi: "Mandiri, Bernalar Kritis", koordinator: "Umi Mahmudatun Nisa, S.Pd." },
  { no: 7, nama: "Koordinator Ekstra Jumat", status: "-", dimensi: "Pengawasan Mutu Ekstrakurikuler", koordinator: "M. Khasan Bisri, S.Kom." },
];

export const PROGRAM_PENDUKUNG = [
  { nama: "Bimbingan Konseling (BK)", pelaksanaan: "Pelayanan individual & klasikal; peningkatan dukungan psikologis & afektif; tiap peserta didik memiliki buku/kartu kendali BK." },
  { nama: "Tambahan Akademik", pelaksanaan: "Bimbingan belajar intensif / Kelas Tambahan untuk persiapan ujian atau remedial." },
  { nama: "Tambahan Non-Akademik", pelaksanaan: "Pembiasaan Ngaji (BTQ), Yasin, Tahlil terjadwal; peminatan olahraga & keterampilan terjadwal." },
  { nama: "Gerakan Literasi Sekolah (GLS)", pelaksanaan: "Tadarus Al-Quran (Juz 30) berjamaah jam pertama; membaca non-fiksi/teks informasi; karya tulis/resume min. 1×/semester; literasi interaktif di Modul Ajar; majalah dinding & hiasan dinding edukatif." },
];

export const PEMBIASAAN = [
  "Upacara bendera setiap Senin & hari-hari besar nasional.",
  "Menyanyikan Indonesia Raya & Mars Syubbanul Wathon / Mars Ma'arif NU.",
  "Mengucapkan Ikrar Pelajar pada upacara.",
  "Berdoa sebelum & sesudah pembelajaran.",
  "Pembiasaan Salat Zuhur berjamaah.",
  "Pembiasaan Salat Duha di pagi hari.",
  "Tadarus rutin, pembacaan Yasin & Tahlil (Jumat/sesuai jadwal).",
  "Budaya 5S (Senyum, Salam, Sapa, Sopan, Santun).",
  "Berpakaian rapi, sopan, menutup aurat.",
  "Datang tepat waktu & membudayakan antre.",
  "Bersalaman / mencium tangan guru apabila bertemu (sesuai protokol kesehatan).",
  "Menjaga kebersihan; membuang sampah pada tempatnya.",
];

export const RAPOR_PENDIDIKAN_2025 = {
  literasiKompetensiMin: 46.88,
  numerasiKompetensiMin: 59.38,
  karakterRerata: 50.08,
  kategori: "Sedang",
  kepemimpinanInstruksional: 65.53,
  kualitasPembelajaran: 57.46,
  manajemenKelas: 61.42,
  dukunganPsikologis: 56.09,
  metodeInteraktif: 54.85,
  refleksiPraktikBaik: 66.77,
  praktikInovatif: 57.54,
  kebhinekaan: 62.55,
  gotongRoyong: 47.93,
  partisipasiOrangTua: 53.09,
  peringkatKabupaten: "Persentil 61–100%",
  peringkatNasional: "Persentil 61–80%",
  // tiga fokus prioritas perbaikan (IRB/PBD)
  prioritas: ["Kemampuan Literasi (membaca teks informasi/non-fiksi)", "Karakter & Nalar Kritis (P5)", "Kualitas Pembelajaran Interaktif"],
};
