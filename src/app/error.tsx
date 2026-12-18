"use client";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/school/common";
import { SITE } from "@/lib/site";

/** Halaman error internal: tampil rapi bergaya pemberitahuan sistem, bukan pesan mentah. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  void error;
  return (
    <section className="relative overflow-hidden bg-navy-deep text-white">
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(135deg,#0a1533_0%,#101e46_45%,#1e4fd6_100%)]" />
      <div aria-hidden className="absolute inset-0 grid-pattern opacity-30" />
      <Container className="relative flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
        <span className="grid h-20 w-20 place-items-center overflow-hidden rounded-[1.5rem] bg-white p-1.5 shadow-2xl shadow-royal/40 ring-1 ring-white/40">
          <Image src="/images/logo-sekolah.png" alt={`Logo ${SITE.name}`} width={68} height={68} className="h-full w-full object-contain" />
        </span>
        <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-soft/15 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-orange-soft ring-1 ring-orange-soft/40">
          Sistem Maintenance
        </span>
        <h1 className="mt-4 text-balance text-3xl font-extrabold leading-tight [font-family:var(--font-heading)] sm:text-4xl">
          Website Sedang Mengalami Gangguan Sementara
        </h1>
        <p className="mt-3 max-w-xl text-balance leading-relaxed text-slate-300">
          Maaf, halaman tidak dapat dimuat saat ini karena sistem sedang dalam perbaikan/maintenance sesaat.
          Silakan coba lagi beberapa saat lagi — data sekolah tetap aman tersimpan.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={() => reset()} className="bg-orange-soft font-bold text-navy-deep shadow-lg shadow-orange-soft/25 hover:bg-orange-soft/90">
            Coba Lagi
          </Button>
          <Button asChild variant="outline" className="border-white/30 text-white hover:bg-white/10">
            <Link href="/">Kembali ke Beranda</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
