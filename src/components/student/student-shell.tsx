"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, FileBadge2, GraduationCap, Home, CalendarDays, BookOpen, ClipboardList, Award, BarChart3, HelpCircle, Megaphone, Settings, LogOut, PenLine } from "lucide-react";
import type { Student } from "@/types/student";
import { cn } from "@/lib/utils";
import { SessionGuard } from "@/components/layout/session-guard";
import { AccountMenu } from "@/components/layout/account-menu";
import { HybridBottomNav, HybridCollapseToggle, HybridDrawer, HybridDrawerTrigger, HybridSidebarNav, useHybridNavCollapsed } from "@/components/layout/hybrid-nav";
import { clearSession } from "@/hooks/use-auto-logout";
import { accountDisplayName, useSessionProfile } from "@/hooks/use-session-profile";
import { useHideOnScroll } from "@/hooks/use-hide-on-scroll";

const NAV = [
  { label: "Ringkasan", href: "/siswa/dashboard", icon: Home, short: "Home" },
  { label: "Jadwal", href: "/siswa/jadwal", icon: CalendarDays, short: "Jadwal" },
  { label: "Mata Pelajaran", href: "/siswa/mata-pelajaran", icon: BookOpen, short: "Mapel" },
  { label: "Tugas", href: "/siswa/tugas", icon: ClipboardList, short: "Tugas" },
  { label: "Kuis", href: "/siswa/kuis", icon: HelpCircle, short: "Kuis" },
  { label: "Nilai", href: "/siswa/nilai", icon: Award, short: "Nilai" },
  { label: "Kehadiran", href: "/siswa/kehadiran", icon: BarChart3, short: "Hadir" },
  { label: "Sertifikat", href: "/siswa/sertifikat", icon: FileBadge2, short: "Sertifikat" },
  { label: "Karya & Artikel", href: "/siswa/karya", icon: PenLine, short: "Karya" },
  { label: "Pengumuman", href: "/siswa/pengumuman", icon: Megaphone, short: "Info" },
  { label: "Pengaturan", href: "/siswa/pengaturan", icon: Settings, short: "Setelan" },
];

export function StudentShell({ student, children, notifications = 0 }: { student: Student | null; children: React.ReactNode; notifications?: number }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname?.startsWith(href + "/");
  const session = useSessionProfile();
  const navAutoHidden = useHideOnScroll();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, toggleCollapsed] = useHybridNavCollapsed("smp453.siswaNavCollapsed");
  const offsetClass = collapsed ? "md:ml-20" : "md:ml-64";
  const displayName = accountDisplayName(session?.name, student?.name, "Siswa");
  // Alumni hanya melihat arsip personalnya (ringkasan, riwayat pelajaran/nilai, pengaturan) —
  // tanpa jadwal, tugas, karya, kehadiran berjalan, dan pengumuman kegiatan sekolah.
  const isAlumni = session?.activeCategoryCode === "ALUMNI";
  const navItems = (isAlumni ? NAV.filter((n) => ["/siswa/dashboard", "/siswa/mata-pelajaran", "/siswa/nilai", "/siswa/sertifikat", "/siswa/pengaturan"].includes(n.href)) : NAV).map((n) =>
    isAlumni && n.href === "/siswa/mata-pelajaran" ? { ...n, label: "Riwayat Pelajaran", short: "Riwayat" } : n,
  );
  const quickItems = navItems.filter((n) => n.href !== "/siswa/pengaturan").slice(0, 4);
  const logout = () => { clearSession(); window.location.href = "/login"; };
  const brand = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-royal"><GraduationCap className="h-5 w-5" aria-hidden /></span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-bold">Akun Siswa</span>
        <span className="block truncate text-[11px] uppercase tracking-wider text-cyan-soft">SMP Empat Lima 3</span>
      </span>
    </>
  );
  const footerLinks = (
    <>
      <Link href="/" onClick={() => setDrawerOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" /> Situs sekolah</Link>
      <button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" /> Keluar</button>
    </>
  );
  return (
    <div className="portal-theme min-h-screen bg-cream">
      {/* Sidebar tablet & desktop (bisa diperkecil) */}
      <aside aria-label="Navigasi siswa" className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col theme-sidebar text-white transition-[width] duration-300 md:flex", collapsed ? "w-20" : "w-64")}>
        <div className={cn("flex h-16 items-center border-b border-white/10", collapsed ? "justify-center px-2" : "gap-3 px-4")}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-royal"><GraduationCap className="h-5 w-5" aria-hidden /></span>
          {!collapsed && <div className="min-w-0 leading-tight"><p className="text-sm font-bold">Akun Siswa</p><p className="text-[11px] uppercase tracking-wider text-cyan-soft">SMP Empat Lima 3</p></div>}
        </div>
        <HybridSidebarNav items={navItems} collapsed={collapsed} isActive={isActive} ariaLabel="Menu siswa" className="flex-1 overflow-y-auto p-3" />
        <div className="border-t border-white/10 p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1">
              <Link href="/" aria-label="Kembali ke website utama" title="Kembali ke website utama" className="grid h-10 w-10 place-items-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" aria-hidden /></Link>
              <button type="button" onClick={logout} aria-label="Keluar" title="Keluar" className="grid h-10 w-10 place-items-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" aria-hidden /></button>
            </div>
          ) : footerLinks}
        </div>
      </aside>

      {/* Header */}
      <header className={cn("theme-hero-band sticky top-0 z-20 flex h-16 items-center justify-between gap-3 px-4 text-white shadow-lg shadow-navy-deep/20 lg:px-6", offsetClass)}>
        <div className="flex min-w-0 items-center gap-2">
          <HybridDrawerTrigger onClick={() => setDrawerOpen(true)} className="text-white hover:bg-white/10 hover:text-white" />
          <HybridCollapseToggle collapsed={collapsed} onToggle={toggleCollapsed} className="text-white hover:bg-white/10 hover:text-white" />
          <StudentAvatar student={student} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{displayName}</p>
            <p className="truncate text-xs text-cyan-100/85">{student ? (student.isSimulation ? `Siswa · TP ${student.academicYear}` : `NIS ${student.nis} · NISN ${student.nisn} · ${student.className} · TP ${student.academicYear}`) : " "}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isAlumni && (
            <Link href="/siswa/pengumuman" aria-label="Notifikasi" className="relative grid h-10 w-10 place-items-center rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20">
              <Bell className="h-5 w-5" aria-hidden />
              {notifications > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange-soft px-1 text-[10px] font-bold text-navy-deep">{notifications}</span>}
            </Link>
          )}
          <AccountMenu loginPath="/login" />
        </div>
      </header>

      <div className={offsetClass}>
        <div className="p-4 pb-28 md:pb-6 lg:p-6">{children}</div>
      </div>

      <HybridDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        ariaLabel="Menu siswa"
        header={<>{brand}<span className="min-w-0 leading-tight"><span className="block truncate text-xs font-semibold text-white">{displayName}</span><span className="block text-[11px] text-cyan-soft">Siswa · SMP Empat Lima 3</span></span></>}
        items={navItems}
        isActive={isActive}
        footer={footerLinks}
      />
      <HybridBottomNav items={quickItems} isActive={isActive} open={drawerOpen} menuActive={isActive("/siswa/pengaturan")} onMenu={() => setDrawerOpen(true)} autoHidden={navAutoHidden} ariaLabel="Navigasi bawah siswa" />
      <SessionGuard loginPath="/login" />
    </div>
  );
}

export function StudentAvatar({ student, size = 48 }: { student: Student | null; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-full border bg-muted" style={{ width: size, height: size }}>
      {student?.photoUrl ? <Image src={student.photoUrl} alt={student.name} width={size} height={size} className="h-full w-full object-cover" /> : <span className="text-lg font-bold text-royal" aria-hidden>{(student?.name ?? "?").charAt(0)}</span>}
    </span>
  );
}
