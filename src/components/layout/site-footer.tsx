"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { MapPin, Mail, Phone, MessageCircle, Music2 } from "lucide-react";
import { Facebook, Instagram, Youtube } from "@/components/school/brand-icons";
import { NAV_ITEMS, SITE } from "@/lib/site";
import type { NavItem, SocialPlatformInfo } from "@/types";
import { confirmLeave } from "@/components/school/social-viewer";

export function SiteFooter({ nav, contact, socialAccounts = [] }: { nav?: NavItem[]; contact?: { whatsapp: string; email: string; phone: string }; socialAccounts?: SocialPlatformInfo[] } = {}) {
  const items = nav && nav.length ? nav : (NAV_ITEMS as NavItem[]);
  const pathname = usePathname();
  const hidden = pathname?.startsWith("/admin") || pathname?.startsWith("/login") || pathname?.startsWith("/siswa") || pathname?.startsWith("/wali-kelas") || pathname?.startsWith("/kepala-sekolah") || pathname?.startsWith("/guru");
  // Inisialisasi malas: nilai dibaca sekali saat mount, bukan lewat setState di effect.
  const [year] = useState(() => new Date().getFullYear());
  const addressLine = `${SITE.address.street}, Ds. ${SITE.address.kelurahan}, Kec. ${SITE.address.kecamatan}, ${SITE.address.kota}, ${SITE.address.provinsi} ${SITE.address.postalCode}`;

  if (hidden) return null;
  return (
    <footer className="mt-16 bg-navy-deep text-slate-300">
      {/* CTA strip */}
      <div className="border-b border-white/10 bg-royal/20">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 sm:px-6 md:flex-row lg:px-8">
          <div>
            <p className="text-lg font-bold text-white">Tertarik bergabung di {SITE.name}?</p>
            <p className="text-sm text-slate-300">Lihat informasi PPDB tahun ajaran baru dan prosedur pendaftaran.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className="rounded-xl border border-white/25 px-5 py-3 font-semibold text-white transition hover:bg-white/10">Masuk / Portal Akun</Link>
            <Link href="/ppdb" className="rounded-xl bg-orange-soft px-6 py-3 font-bold text-navy-deep transition-transform hover:scale-[1.02] hover:bg-orange-soft/90">Informasi PPDB</Link>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-9 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        {/* Tentang */}
        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Tentang</h2>
          <Link href="/" className="flex items-center gap-3" aria-label={`${SITE.name} - Beranda`}>
            <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-white p-0.5">
              <Image src="/images/logo-sekolah.webp" alt="Logo sekolah" width={44} height={44} className="h-full w-full object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block font-bold tracking-wide text-white">SMP EMPAT LIMA 3</span>
              <span className="block text-xs font-medium uppercase tracking-[0.18em] text-cyan-soft">Kedungpring</span>
            </span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{SITE.description}</p>
          <p className="mt-3 text-sm text-slate-400">{SITE.tagline}</p>
          <p className="mt-2 text-sm text-slate-400">Di bawah naungan {SITE.foundation}</p>
          <p className="mt-2 text-xs text-slate-500">Dikenal juga sebagai SMP 45 3 Kedungpring / SMP453KDP.</p>
          <Link href="/profil" className="mt-4 inline-block rounded-lg border border-white/10 px-4 py-2 text-sm font-medium transition-colors hover:border-cyan-soft hover:text-white">
            Selengkapnya tentang sekolah →
          </Link>
        </div>

        {/* Navigasi */}
        <nav aria-label="Navigasi footer">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Navigasi</h2>
          <ul className="grid gap-2 text-sm">
            {[...items.slice(0, 8), ...(items.some((i) => i.href === "/media-sosial") ? [] : [{ label: "Media Sosial", href: "/media-sosial" }])].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="transition-colors hover:text-white">{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Kontak */}
        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Kontak</h2>
          <ul className="grid gap-3 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan-soft" aria-hidden />
              <span>{addressLine}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-cyan-soft" aria-hidden />
              <span>WhatsApp: {contact?.whatsapp || SITE.contact.whatsapp || (<span className="italic text-slate-300">Belum tersedia</span>)}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-cyan-soft" aria-hidden />
              <span>Telepon: {contact?.phone || SITE.contact.phone || (<span className="italic text-slate-300">Belum tersedia</span>)}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-cyan-soft" aria-hidden />
              <span>Email: {contact?.email || SITE.contact.email || (<span className="italic text-slate-300">Belum tersedia</span>)}</span>
            </li>
          </ul>
          <div className="mt-5 flex items-center gap-3" aria-label="Media sosial">
            {socialAccounts.map((acc) => {
              const Icon = acc.platform === "facebook" ? Facebook : acc.platform === "instagram" ? Instagram : acc.platform === "youtube" ? Youtube : Music2;
              return (
                <button key={acc.id} type="button" aria-label={acc.label || acc.platform} onClick={() => { if (acc.url && confirmLeave(acc.url)) window.open(acc.url, "_blank", "noopener,noreferrer"); }} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 transition-colors hover:border-cyan-soft hover:text-white" title={acc.label || acc.platform}>
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              );
            })}
            <Link href="/media-sosial" aria-label="Semua media sosial" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 transition-colors hover:border-cyan-soft hover:text-white"><span className="text-xs font-bold" aria-hidden>···</span></Link>
          </div>
        </div>

        {/* Media sosial + peta singkat */}
        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Media Sosial</h2>
          {socialAccounts.length > 0 ? (
            <ul className="grid gap-2 text-sm">
              {socialAccounts.map((acc) => (
                <li key={acc.id}>
                  <button type="button" onClick={() => { if (acc.url && confirmLeave(acc.url)) window.open(acc.url, "_blank", "noopener,noreferrer"); }} className="text-left transition-colors hover:text-white">
                    {acc.label || acc.platform}{acc.username ? ` (${acc.username})` : ""}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">Belum ada akun media sosial resmi yang dikonfirmasi.</p>
          )}
          <Link href="/media-sosial" className="mt-3 inline-block rounded-lg border border-white/10 px-4 py-2 text-sm font-medium transition-colors hover:border-cyan-soft hover:text-white">
            Semua Media Sosial
          </Link>
          <div className="mt-5 rounded-xl border border-white/10 p-3 text-xs text-slate-400">
            <p className="font-semibold text-slate-300">Lokasi</p>
            <p className="mt-1">Majenang, Kedungpring, Lamongan, Jawa Timur, Indonesia</p>
            <Link href="/kontak" className="mt-2 inline-block text-cyan-soft hover:underline">Lihat peta & kontak →</Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-300 sm:flex-row sm:px-6 lg:px-8">
          <p>© {year ?? ""} {SITE.name}. Hak cipta dilindungi. Di bawah {SITE.foundation}. <span className="text-slate-400">· Dikembangkan oleh M. Khasan Bisri</span></p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href="/kebijakan-privasi" className="hover:text-white hover:underline">Kebijakan Privasi</Link>
            <span aria-hidden className="text-slate-500">·</span>
            <Link href="/syarat-ketentuan" className="hover:text-white hover:underline">Syarat &amp; Ketentuan</Link>
            <span className="text-slate-500" title={`Versi portal ${SITE.version}`}>v{SITE.version}</span>
          </p>
          <p>Website resmi · {SITE.npsnPlaceholder}</p>
        </div>
      </div>
    </footer>
  );
}
