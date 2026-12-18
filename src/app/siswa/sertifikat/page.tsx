"use client";

import Link from "next/link";
import { Award, CalendarDays, FileBadge2, Hash } from "lucide-react";
import { useStudent } from "@/components/student/student-context";
import { StudentEmpty, StudentError, StudentLoading, SectionTitle } from "@/components/student/student-states";
import { Card } from "@/components/ui/card";

export default function Page() {
  const { data, loading, error, reload } = useStudent();

  if (loading) return <StudentLoading />;
  if (error) return <StudentError message={error} onRetry={reload} />;
  if (!data) {
    return <StudentEmpty title="Tidak ada data siswa" description="Akun siswa belum terhubung ke sistem." />;
  }

  const certs = data.certificates ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <SectionTitle title="Sertifikat Saya" />
        <p className="text-sm text-muted-foreground">
          Sertifikat dan penghargaan yang diterbitkan atas nama <strong className="text-navy-deep">{data.student.name}</strong>.
          Hanya sertifikat milik Anda yang ditampilkan di sini.
          {data.student.isSimulation ? " (Simulasi.)" : ""}
        </p>
      </div>

      {certs.length === 0 ? (
        <StudentEmpty
          title="Belum ada sertifikat"
          description="Sertifikat akan tampil di sini setelah diterbitkan sekolah untuk Anda."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {certs.map((c) => {
            const issued = c.issuedOn ? new Date(c.issuedOn) : null;
            const validDate = issued && !Number.isNaN(issued.getTime());
            return (
              <Card key={c.id} className="border bg-white p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-orange-soft/15 text-orange-700" aria-hidden>
                    <Award className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-navy-deep">{c.achievement || "Sertifikat"}</p>
                    <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <dt className="sr-only">Nomor sertifikat</dt>
                        <dd className="tabular-nums">{c.number || "Belum ada nomor"}</dd>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <dt className="sr-only">Tanggal terbit</dt>
                        <dd>
                          {validDate
                            ? issued.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
                            : "Tanggal terbit belum tercatat"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="flex flex-wrap items-center gap-3 border bg-cream p-4 text-sm">
        <FileBadge2 className="h-5 w-5 shrink-0 text-royal" aria-hidden />
        <p className="min-w-0 flex-1 text-muted-foreground">
          Sertifikat dibuat dan diterbitkan melalui E-PRESENSI (SiKANDA 45-3), lalu tampil otomatis di sini untuk siswa yang bersangkutan.
        </p>
        <Link href="/siswa/nilai" className="font-semibold text-royal hover:underline">
          Lihat nilai saya
        </Link>
      </Card>
    </div>
  );
}
