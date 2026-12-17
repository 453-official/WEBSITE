"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, FileText, FolderOpen, Image, Megaphone, Newspaper, Trophy, Users, Video, CalendarDays, Share2, ClipboardList } from "lucide-react";
import { StatCard, type StatTone } from "@/components/dashboard/stat-card";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, DonutChart } from "@/components/school/charts";
import { SimulatedBadge } from "@/components/school/common";
import { PUBLISHED_NEWS, MOCK_NEWS } from "@/lib/data/news";
import { MOCK_ALBUMS, MOCK_EVENTS, MOCK_PHOTOS, MOCK_VIDEOS, MOCK_ANNOUNCEMENTS, MOCK_PROGRAMS, MOCK_TEACHERS, MOCK_ACHIEVEMENTS } from "@/lib/data/content";
import { ADMIN_NAV } from "@/lib/admin-nav";
import { isAdminPengelolaPath } from "@/types/roles";
import { isMenuHidden, useHiddenAdminMenus } from "@/hooks/use-hidden-admin-menus";
import { useEffect, useState } from "react";
import { SyncCenter } from "@/components/admin/sync-center";
import { AttendanceStats } from "@/components/admin/attendance-stats";

const MOCK_STATS = [
  { label: "Berita terbit", value: PUBLISHED_NEWS.length, icon: Newspaper, href: "/admin/berita" },
  { label: "Total berita", value: MOCK_NEWS.length, icon: FileText, href: "/admin/berita" },
  { label: "Foto galeri", value: MOCK_PHOTOS.length, icon: Image, href: "/admin/galeri" },
  { label: "Video", value: MOCK_VIDEOS.length, icon: Video, href: "/admin/video" },
  { label: "Prestasi", value: MOCK_ACHIEVEMENTS.length, icon: Trophy, href: "/admin/prestasi" },
  { label: "Pengumuman", value: MOCK_ANNOUNCEMENTS.length, icon: Megaphone, href: "/admin/pengumuman" },
  { label: "Program", value: MOCK_PROGRAMS.length, icon: ClipboardList, href: "/admin/program" },
  { label: "Guru & staf", value: MOCK_TEACHERS.length, icon: Users, href: "/admin/guru" },
  { label: "Album dokumentasi", value: MOCK_ALBUMS.length, icon: FolderOpen, href: "/admin/album" },
  { label: "Agenda mendatang", value: MOCK_EVENTS.filter((e) => new Date(e.date).getTime() >= Date.now()).length, icon: CalendarClock, href: "/admin/kalender" },
];

export default function AdminDashboard() {
  const [restricted, setRestricted] = useState(true);
  const [stats, setStats] = useState(MOCK_STATS);
  const [live, setLive] = useState(false);
  const [newsStatus, setNewsStatus] = useState({ published: PUBLISHED_NEWS.length, draft: MOCK_NEWS.filter((n) => n.status === "draft").length, scheduled: MOCK_NEWS.filter((n) => n.status === "scheduled").length });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { createClient } = await import("@/lib/supabase/client");
        const sb = createClient();
        if (!sb) return;
        const tables = ["news", "gallery_photos", "gallery_videos", "achievements", "announcements", "programs", "teachers", "gallery_albums"] as const;
        const today = new Date().toISOString().slice(0, 10);
        const results = await Promise.all([
          sb.from("news").select("*", { count: "exact", head: true }).eq("status", "published"),
          ...tables.map((t) => sb.from(t).select("*", { count: "exact", head: true })),
          sb.from("calendar_events").select("*", { count: "exact", head: true }).gte("date", today),
          sb.from("news").select("*", { count: "exact", head: true }).eq("status", "draft"),
          sb.from("news").select("*", { count: "exact", head: true }).eq("status", "scheduled"),
        ]);
        if (cancelled) return;
        const counts = results.map((r) => (r as { count?: number | null }).count ?? 0);
        if (counts.every((c) => typeof c === "number")) {
          setStats(MOCK_STATS.map((s, i) => ({ ...s, value: counts[i] })));
          setNewsStatus({ published: counts[0], draft: counts[10] ?? 0, scheduled: counts[11] ?? 0 });
          setLive(true);
        }
      } catch { /* fallback mock */ }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    // Tingkat admin efektif dari sesi server (profil + kategori akses); gagal-aman sebagai terbatas.
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.user) return;
        const isRestricted = d.user.isRestrictedAdmin === true || (d.user.isRestrictedAdmin === undefined && d.user.role === "admin_pengelola");
        setRestricted(isRestricted && d.user.isSuperAdmin !== true);
      })
      .catch(() => {});
  }, []);
  const hiddenMenus = useHiddenAdminMenus();
  const menus = ADMIN_NAV
    .filter((m) => !isMenuHidden(m.href, hiddenMenus))
    .filter((m) => (restricted ? isAdminPengelolaPath(m.href) : true));
  const drafts = newsStatus.draft;
  const scheduled = newsStatus.scheduled;

  return (
    <>
      <AdminPageHeader title="Dashboard utama" description={live ? "Ringkasan konten dari Supabase (angka diperbarui langsung dari basis data)." : "Ringkasan konten & aktivitas. Data pada halaman ini contoh/simulasi."} />
      {!live && <div className="mb-4"><SimulatedBadge label="Simulasi dashboard — belum terhubung backend" /></div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value} href={s.href} tone={([ "royal", "orange", "emerald", "sky", "amber" ] as StatTone[])[i % 5]} />
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="border bg-white p-4">
          <h2 className="mb-4 font-bold text-navy-deep">Status Konten</h2>
          <DonutChart title="Berita berdasarkan status" totalLabel="Artikel" data={[{ label: "Terbit", value: newsStatus.published, color: "#10b981" }, { label: "Draft", value: drafts, color: "#94a3b8" }, { label: "Terjadwal", value: scheduled, color: "#f59e42" }]} />
        </Card>
        <Card className="border bg-white p-4">
          <h2 className="mb-4 font-bold text-navy-deep">Aktivitas Konten</h2>
          <BarChart data={[{ label: "Berita", value: stats[1]?.value ?? 0 }, { label: "Foto", value: stats[2]?.value ?? 0 }, { label: "Album", value: stats[8]?.value ?? 0 }, { label: "Video", value: stats[3]?.value ?? 0 }, { label: "Prestasi", value: stats[4]?.value ?? 0 }, { label: "Pengumuman", value: stats[5]?.value ?? 0 }]} />
        </Card>
      </div>

      {/* Quick actions */}
      <Card className="mt-4 border bg-white p-4">
        <h2 className="mb-4 font-bold text-navy-deep">Aksi Cepat</h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/berita/baru" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md">+ Berita baru</Link>
          <Link href="/admin/galeri" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><Image className="mr-1 inline h-4 w-4" /> Upload foto</Link>
          <Link href="/admin/pengumuman" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><Megaphone className="mr-1 inline h-4 w-4" /> Pengumuman</Link>
          <Link href="/admin/kalender" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><CalendarDays className="mr-1 inline h-4 w-4" /> Kegiatan</Link>
          <Link href="/admin/media-sosial" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><Share2 className="mr-1 inline h-4 w-4" /> Media sosial</Link>
          <Link href="/admin/pengguna" className="inline-flex items-center gap-1 rounded-xl border border-royal/15 bg-gradient-to-r from-white to-royal/5 px-3.5 py-2 text-sm font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><Users className="mr-1 inline h-4 w-4" /> Lihat semua pengguna</Link>
          <a href="/api/sso/quick-login?app=epresensi" className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-royal to-cyan-soft px-3.5 py-2 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">Buka SiKANDA 45-3 (E-PRESENSI) tanpa login ulang <ArrowRight className="inline h-4 w-4" /></a>
        </div>
      </Card>

      {/* Statistik kehadiran internal (hanya dashboard login, tidak publik) */}
      <div className="mt-4"><AttendanceStats /></div>

      {/* Sistem & sinkronisasi */}
      {!restricted && <div className="mt-8"><SyncCenter /></div>}

      {/* Manajemen sistem website */}
      {!restricted && <Card className="mt-4 border bg-white p-4">
        <h2 className="mb-4 font-bold text-navy-deep">Manajemen Sistem Website</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/admin/pengaturan" className="rounded-xl border border-royal/15 bg-gradient-to-br from-white to-royal/5 px-4 py-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><p className="font-semibold text-navy-deep">Pengaturan umum</p><p className="text-xs text-muted-foreground">Identitas, kontak, peta</p></Link>
          <Link href="/admin/pengguna" className="rounded-xl border border-royal/15 bg-gradient-to-br from-white to-royal/5 px-4 py-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><p className="font-semibold text-navy-deep">Hak akses / Pengguna</p><p className="text-xs text-muted-foreground">RBAC admin</p></Link>
          <Link href="/admin/pengaturan" className="rounded-xl border border-royal/15 bg-gradient-to-br from-white to-royal/5 px-4 py-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><p className="font-semibold text-navy-deep">Maintenance mode</p><p className="text-xs text-muted-foreground">Mode pemeliharaan</p></Link>
          <Link href="/admin/pengaturan" className="rounded-xl border border-royal/15 bg-gradient-to-br from-white to-royal/5 px-4 py-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><p className="font-semibold text-navy-deep">Keamanan</p><p className="text-xs text-muted-foreground">Sesi, 2FA, audit</p></Link>
        </div>
      </Card>}

      {/* All menus */}
      <Card className="mt-4 border bg-white p-4">
        <h2 className="mb-4 font-bold text-navy-deep">{restricted ? "Seluruh Informasi Situs (Pengelola Dasar)" : "Semua Menu Dashboard — Kelola Seluruh Sistem"}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {menus.map((m) => <Link key={m.href} href={m.href} className="flex items-center gap-2 rounded-xl border border-royal/10 bg-gradient-to-r from-white to-cream px-3 py-2.5 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md"><m.icon className="h-4 w-4 text-royal" aria-hidden />{m.label}</Link>)}
        </div>
      </Card>
    </>
  );
}
