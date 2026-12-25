import Link from "next/link";
import { FileText, Lock } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { KOSP } from "@/lib/data/kosp";
import { KOSP_INTERNAL, KOSP_REVIEW_HISTORY, KOSP_REVISION_NOTES } from "@/lib/data/kosp-internal";

/**
 * Area internal KOSP/KSP (Server Component).
 *
 * Data di halaman ini diimpor dari modul server-only `kosp-internal.ts` dan
 * dirender di server. Rute berada di bawah `/admin/*` sehingga middleware
 * mewajibkan sesi administrator/kepala sekolah (Admin Pengelola dibatasi
 * whitelist konten dan tidak termasuk halaman ini).
 */
export default function Page() {
  const verifikator = [
    { peran: KOSP_INTERNAL.pengawas.jabatan, ...KOSP_INTERNAL.pengawas },
    { peran: KOSP_INTERNAL.pembina.jabatan, ...KOSP_INTERNAL.pembina },
  ];
  return (
    <>
      <AdminPageHeader
        title="KOSP/KSP internal"
        description="Data penyusunan, pemeriksaan, dan pengesahan internal. Halaman ini tidak ditampilkan pada situs publik."
      />
      <p className="mb-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          <strong>Area internal.</strong> Nama tim, penata letak, verifikator, dan NIP hanya tampil di sini untuk administrator/kepala sekolah
          sesuai kewenangan. Ringkasan publiknya berada di <Link href="/akademik/kosp" className="font-semibold underline">/akademik/kosp</Link>.
        </span>
      </p>

      <div className="grid gap-4">
        <Card className="border bg-white p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-navy-deep"><FileText className="h-4 w-4" aria-hidden /> Status dokumen</h2>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-navy-deep">Dokumen</dt><dd className="text-muted-foreground">{KOSP.title} TP {KOSP.academicYear}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Status</dt><dd className="text-muted-foreground">{KOSP.status}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Tanggal tetapkan (internal)</dt><dd className="text-muted-foreground">{KOSP_INTERNAL.tanggalTetapkan}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Tanggal pengesahan</dt><dd className="text-muted-foreground">{KOSP.tanggalPengesahan}</dd></div>
          </dl>
        </Card>

        <Card className="border bg-white p-5">
          <h2 className="mb-3 font-bold text-navy-deep">Tim penyusun & pembagian tugas</h2>
          <dl className="grid gap-3 text-sm">
            <div><dt className="font-semibold text-navy-deep">Penanggung jawab</dt><dd className="text-muted-foreground">{KOSP_INTERNAL.penanggungJawab}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Tim penyusun</dt><dd className="text-muted-foreground">{KOSP_INTERNAL.timPenyusun.join(", ")}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Penata letak</dt><dd className="text-muted-foreground">{KOSP_INTERNAL.penataLetak.join(", ")}</dd></div>
            <div><dt className="font-semibold text-navy-deep">Ketua komite sekolah</dt><dd className="text-muted-foreground">{KOSP_INTERNAL.ketuaKomite}</dd></div>
          </dl>
        </Card>

        <Card className="border bg-white p-5">
          <h2 className="mb-3 font-bold text-navy-deep">Verifikator & pejabat pengesah</h2>
          <div className="grid gap-3">
            {verifikator.map((v) => (
              <div key={v.peran} className="rounded-xl border p-3 text-sm">
                <p className="font-semibold text-navy-deep">{v.peran}</p>
                <p className="text-muted-foreground">{v.nama} · NIP {v.nip}</p>
                <p className="text-muted-foreground">{v.instansi}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Nama dan NIP di atas bersifat internal. Halaman publik hanya menampilkan status, tanggal pengesahan, dan instansi pengesah.</p>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border bg-white p-5">
            <h2 className="mb-2 font-bold text-navy-deep">Riwayat pemeriksaan</h2>
            {KOSP_REVIEW_HISTORY.length ? (
              <ul className="grid gap-2 text-sm text-muted-foreground">{KOSP_REVIEW_HISTORY.map((h, i) => <li key={`${h.at}-${i}`}>{h.at} — {h.actor}: {h.note}</li>)}</ul>
            ) : <p className="text-sm text-muted-foreground">Belum dicatat sebagai data terstruktur di sistem. Jangan mengisi riwayat dari ingatan tanpa sumber dokumen.</p>}
          </Card>
          <Card className="border bg-white p-5">
            <h2 className="mb-2 font-bold text-navy-deep">Catatan revisi</h2>
            {KOSP_REVISION_NOTES.length ? (
              <ul className="grid gap-2 text-sm text-muted-foreground">{KOSP_REVISION_NOTES.map((h, i) => <li key={`${h.at}-${i}`}>{h.at} — {h.author}: {h.note}</li>)}</ul>
            ) : <p className="text-sm text-muted-foreground">Tidak ada catatan koreksi internal yang tersimpan di portal.</p>}
          </Card>
        </div>

        <Card className="border bg-white p-5">
          <h2 className="mb-2 font-bold text-navy-deep">Arsip dokumen & publikasi</h2>
          <p className="text-sm text-muted-foreground">
            Belum ada berkas KOSP/KSP lengkap yang terhubung ke storage portal, sehingga tombol unduh publik sengaja tidak ditampilkan.
            Klasifikasi berkas KOSP lengkap tetap privat pada registry lampiran. Pengaturan visibilitas halaman ringkasan dapat diubah
            lewat <Link href="/admin/akses-halaman" className="font-semibold text-royal underline">Akses halaman publik/privat</Link> oleh Super Administrator.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Riwayat status saat ini: <strong className="text-navy-deep">{KOSP.status}</strong> — {KOSP.tanggalPengesahan} untuk TP {KOSP.academicYear} ({KOSP.pengesahInstansi}).
          </p>
        </Card>
      </div>
    </>
  );
}
