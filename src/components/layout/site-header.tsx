"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2, ChevronDown, ChevronRight, ClipboardList, GraduationCap, Home, Images, MapPin,
  Megaphone, Menu, Newspaper, Search, Sparkles, Trophy, X,
} from "lucide-react";
import Image from "next/image";
import { NAV_ITEMS, SITE } from "@/lib/site";
import type { NavItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { GlobalSearch } from "@/components/layout/global-search";
import { AccountMenu } from "@/components/layout/account-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { clearSession } from "@/hooks/use-auto-logout";
import { signOut } from "@/lib/supabase/sign-in";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<string, typeof Home> = {
  "/": Home,
  "/profil": Building2,
  "/akademik": GraduationCap,
  "/program": Sparkles,
  "/berita": Newspaper,
  "/galeri": Images,
  "/prestasi": Trophy,
  "/pengumuman": Megaphone,
  "/ppdb": ClipboardList,
  "/kontak": MapPin,
};

export function SiteHeader({ nav }: { nav?: NavItem[] } = {}) {
  const items = nav && nav.length ? nav : (NAV_ITEMS as NavItem[]);
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/category/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setLoggedIn(Boolean(d?.user)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const logout = async () => {
    try { clearSession(); } catch {}
    await signOut();
    window.location.assign("/login");
  };
  const isAdmin = pathname?.startsWith("/admin");
  const isLogin = pathname?.startsWith("/login");
  const isSiswa = pathname?.startsWith("/siswa");
  const isWali = pathname?.startsWith("/wali-kelas");
  const isKepala = pathname?.startsWith("/kepala-sekolah");
  const isGuru = pathname?.startsWith("/guru");
  
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Tutup menu saat rute berubah: menyesuaikan state saat prop berubah
  // (pola resmi React) alih-alih setState sinkron di dalam effect.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
    setOpenMenu(null);
    setMobileMenu(null);
  }

  // Keyboard shortcut: Cmd/Ctrl + K opens global search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (isAdmin || isLogin || isSiswa || isWali || isKepala || isGuru) return null; // dashboard, portal login & siswa punya shell sendiri

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-colors duration-300",
        scrolled ? "bg-navy-deep/95 backdrop-blur-xl border-b border-white/10" : "bg-navy-deep border-b border-white/5"
      )}
    >
      <div aria-hidden className="h-0.5 bg-gradient-to-r from-royal via-cyan-soft to-orange-soft" />
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-16 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label={`${SITE.name} - Beranda`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-lg shadow-royal/30 ring-1 ring-white/40 transition-transform duration-300 hover:scale-105">
            <Image src="/images/logo-sekolah.webp" alt="Logo sekolah" width={40} height={40} className="h-full w-full object-contain" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold tracking-wide text-white sm:text-base">SMP EMPAT LIMA 3</span>
            <span className="block truncate text-[11px] font-medium uppercase tracking-[0.18em] text-cyan-soft">Kedungpring</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 xl:flex">
          {items.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
            const Icon = NAV_ICONS[item.href];
            if (item.children) {
              return (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => setOpenMenu(item.href)}
                  onMouseLeave={() => setOpenMenu(null)}
                >
                  <button
                    type="button"
                    aria-expanded={openMenu === item.href}
                    aria-haspopup="true"
                    data-active={active || undefined}
                    onClick={() => setOpenMenu(openMenu === item.href ? null : item.href)}
                    className={cn(
                      "nav-link flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300",
                      active ? "bg-white/10 text-cyan-soft" : "text-slate-200 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    {Icon && <Icon className={cn("h-4 w-4", active ? "text-orange-soft" : "text-cyan-soft/80")} aria-hidden />}
                    {item.label}
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-300", openMenu === item.href && "rotate-180")} aria-hidden />
                  </button>
                  {openMenu === item.href && (
                    <div className="dropdown-panel glass-dark absolute left-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-2xl shadow-2xl shadow-navy-deep/60 ring-1 ring-white/15">
                      <div aria-hidden className="h-1 bg-gradient-to-r from-royal via-cyan-soft to-orange-soft" />
                      <ul className="grid gap-0.5 p-2">
                        <li>
                          <Link href={item.href} className="block rounded-xl bg-royal/25 px-3.5 py-2.5 text-sm font-bold text-cyan-soft transition-colors hover:bg-royal/40">
                            Ringkasan {item.label}
                          </Link>
                        </li>
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link href={child.href} className="group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm text-slate-200 transition-all duration-200 hover:bg-white/10 hover:pl-4 hover:text-white">
                              <span>{child.label}</span>
                              <ChevronRight className="h-4 w-4 shrink-0 text-cyan-soft opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-active={active || undefined}
                className={cn(
                  "nav-link rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300",
                  active ? "bg-white/10 text-white" : "text-slate-200 hover:bg-white/5 hover:text-white"
                )}
              >
                {Icon && <Icon className={cn("mr-1.5 inline h-4 w-4 align-[-2px]", active ? "text-orange-soft" : "text-cyan-soft/80")} aria-hidden />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle className="text-slate-200 hover:bg-white/10 hover:text-white" />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cari (Ctrl+K)"
            className="text-slate-200 hover:bg-white/10 hover:text-white"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="h-5 w-5" aria-hidden />
          </Button>
          {loggedIn ? (
            <AccountMenu loginPath="/login" />
          ) : (
            <Button asChild variant="outline" className="hidden border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white sm:inline-flex">
              <Link href="/login">Masuk</Link>
            </Button>
          )}
          <Button asChild className="hidden bg-orange-soft text-navy-deep hover:bg-orange-soft/90 sm:inline-flex">
            <Link href="/ppdb">PPDB</Link>
          </Button>
          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Buka menu" className="text-slate-200 hover:bg-white/10 hover:text-white xl:hidden">
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto bg-navy-deep text-white">
              <SheetTitle className="sr-only">Menu navigasi</SheetTitle>
              <div className="mt-2 flex items-center gap-3 px-3 pb-4 pt-2">
                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-0.5 ring-1 ring-white/40">
                  <Image src="/images/logo-sekolah.webp" alt="" width={44} height={44} className="h-full w-full object-contain" />
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-bold tracking-wide text-white">SMP EMPAT LIMA 3</span>
                  <span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-cyan-soft">Kedungpring</span>
                </span>
              </div>
              <div aria-hidden className="mx-3 h-px bg-gradient-to-r from-royal via-cyan-soft/60 to-transparent" />
              <nav aria-label="Navigasi mobile" className="mt-4 flex flex-col gap-1 px-2 pb-6">
                <Link href="/" className="rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10"><Home className="mr-2 inline h-4 w-4 align-[-2px] text-cyan-soft/80" aria-hidden />Beranda</Link>
                {items.filter((i) => i.href !== "/").map((item) => {
                  const hasChildren = Boolean(item.children?.length);
                  const expanded = mobileMenu === item.href;
                  const Icon = NAV_ICONS[item.href];
                  return (
                    <div key={item.href}>
                      {hasChildren ? (
                        <div className="flex items-center">
                          <Link href={item.href} className="min-w-0 flex-1 rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10">{Icon && <Icon className="mr-2 inline h-4 w-4 align-[-2px] text-cyan-soft/80" aria-hidden />}{item.label}</Link>
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={`${expanded ? "Tutup" : "Buka"} submenu ${item.label}`}
                            onClick={() => setMobileMenu(expanded ? null : item.href)}
                            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                          >
                            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
                          </button>
                        </div>
                      ) : (
                        <Link href={item.href} className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10">{Icon && <Icon className="mr-2 inline h-4 w-4 align-[-2px] text-cyan-soft/80" aria-hidden />}{item.label}</Link>
                      )}
                      {hasChildren && expanded && (
                        <ul className="anim-fade-up ml-3 grid gap-0.5 border-l border-cyan-soft/25 pl-3 pb-1 pt-1">
                          {item.children!.map((c) => (
                            <li key={c.href}>
                              <Link href={c.href} className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white">{c.label}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
                <Link href="/media-sosial" className="rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10">Media Sosial</Link>
                {loggedIn ? (
                  <>
                    <Link href="/akun" className="rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10">Profil Akun</Link>
                    <Link href="/akun#pengaturan" className="rounded-lg px-3 py-2.5 font-semibold hover:bg-white/10">Pengaturan Akun</Link>
                    <button type="button" onClick={logout} className="mt-3 rounded-lg border border-red-300/40 px-3 py-3 text-center font-semibold text-red-200 hover:bg-white/10">Keluar</button>
                  </>
                ) : (
                  <Link href="/login" className="mt-3 rounded-lg border border-white/25 px-3 py-3 text-center font-semibold hover:bg-white/10">Masuk</Link>
                )}
                <Link href="/ppdb" className="mt-2 rounded-lg bg-orange-soft px-3 py-3 text-center font-bold text-navy-deep">PPDB</Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
