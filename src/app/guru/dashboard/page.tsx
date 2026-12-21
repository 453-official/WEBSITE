"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, BookOpen, Layers, CalendarDays, ClipboardList, CheckCircle2, Thermometer, CalendarCheck, Ban, RefreshCw, ArrowRight, FileText, Megaphone, Newspaper, Settings, Monitor, LibraryBig, GraduationCap, ClipboardCheck, type LucideIcon } from "lucide-react";
import { GuruShellRoute } from "@/components/guru/guru-shell-route";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { fetchGuruSummary } from "@/lib/services/guru-service";
import { useSessionProfile } from "@/hooks/use-session-profile";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SikandaSwitch } from "@/components/school/sikanda-switch";
import type { GuruSummary } from "@/types/guru";

export default function Page() { return <GuruShellRoute><Inner /></GuruShellRoute>; }

interface Shortcut { label: string; href: string; desc: string; icon: LucideIcon }
interface DashConfig {
  title: string; subtitle: string;
  firstLabel: string;
  fourthLabel: string; fourthValue: (s: GuruSummary) => number;
  showAttendance: boolean; showSchedule: boolean;
  focusTitle?: string; focusDesc?: string;
  shortcuts: Shortcut[];
}

const CONFIG: Record<string, DashConfig> = {
  GURU: {
    title: "Ringkasan Guru", subtitle: "Kelas diampu, jadwal, materi, tugas, kuis, kehadiran, nilai.",
    firstLabel: "Kelas diampu", fourthLabel: "Belum dinilai", fourthValue: (s) => s.assignmentsToGrade,
    showAttendance: true, showSchedule: true,
    shortcuts: [
      { label: "Buat tugas / lihat pengumpulan", href: "/guru/tugas", desc: "Kelola tugas kelas Anda", icon: ClipboardList },
      { label: "Catat kehadiran", href: "/guru/kehadiran", desc: "Presensi kelas hari ini", icon: ClipboardCheck },
      { label: "Input nilai", href: "/guru/nilai", desc: "Nilai tugas dan kuis", icon: BookOpen },
    ],
  },
  WAKA_KURIKULUM: {
    title: "Ringkasan Waka Kurikulum", subtitle: "Pemantauan kurikulum, jadwal, mata pelajaran, dan materi.",
    firstLabel: "Kelas terpantau", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: true,
    focusTitle: "Fokus bidang kurikulum", focusDesc: "Tinjau keterlaksanaan kurikulum Merdeka, KOSP/KSP, jadwal pelajaran, dan materi ajar guru.",
    shortcuts: [
      { label: "Mata pelajaran", href: "/guru/mata-pelajaran", desc: "Struktur mapel per kelas", icon: BookOpen },
      { label: "Materi ajar", href: "/guru/materi", desc: "Bahan ajar guru", icon: FileText },
      { label: "Jadwal mengajar", href: "/guru/jadwal", desc: "Sebaran jadwal hari ini", icon: CalendarDays },
    ],
  },
  WAKA_KESISWAAN: {
    title: "Ringkasan Waka Kesiswaan", subtitle: "Pemantauan siswa, kehadiran, kegiatan, dan informasi siswa.",
    firstLabel: "Kelas terpantau", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: true, showSchedule: false,
    focusTitle: "Fokus bidang kesiswaan", focusDesc: "Pantau kehadiran dan aktivitas siswa, serta publikasi kegiatan kesiswaan untuk warga sekolah.",
    shortcuts: [
      { label: "Kehadiran siswa", href: "/guru/kehadiran", desc: "Rekap hadir, sakit, izin, alpa", icon: ClipboardCheck },
      { label: "Pengumuman", href: "/guru/pengumuman", desc: "Informasi untuk siswa", icon: Megaphone },
      { label: "Berita & karya", href: "/guru/berita", desc: "Publikasi kegiatan siswa", icon: Newspaper },
    ],
  },
  WAKASEK: {
    title: "Ringkasan Wakil Kepala Sekolah", subtitle: "Pemantauan umum pembelajaran, siswa, dan jadwal sekolah.",
    firstLabel: "Kelas terpantau", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: true, showSchedule: true,
    focusTitle: "Fokus pendampingan kepala sekolah", focusDesc: "Lihat gambaran umum kelas, mata pelajaran, jadwal hari ini, dan rekap kehadiran siswa.",
    shortcuts: [
      { label: "Jadwal mengajar", href: "/guru/jadwal", desc: "Jadwal seluruh guru", icon: CalendarDays },
      { label: "Mata pelajaran", href: "/guru/mata-pelajaran", desc: "Struktur mapel", icon: BookOpen },
      { label: "Pengumuman", href: "/guru/pengumuman", desc: "Informasi sekolah", icon: Megaphone },
    ],
  },
  KEPALA_TU: {
    title: "Ringkasan Kepala Tata Usaha", subtitle: "Administrasi sekolah: data guru, siswa, jadwal, dan informasi resmi.",
    firstLabel: "Kelas tercatat", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: true,
    focusTitle: "Fokus tata usaha", focusDesc: "Data induk guru dan siswa, jadwal, serta publikasi informasi resmi sekolah dikelola dari portal ini.",
    shortcuts: [
      { label: "Jadwal", href: "/guru/jadwal", desc: "Data jadwal sekolah", icon: CalendarDays },
      { label: "Pengumuman", href: "/guru/pengumuman", desc: "Informasi resmi", icon: Megaphone },
      { label: "Berita sekolah", href: "/guru/berita", desc: "Publikasi resmi", icon: Newspaper },
    ],
  },
  KEPALA_LAB_KOMPUTER: {
    title: "Ringkasan Kepala Lab Komputer", subtitle: "Jadwal penggunaan lab, mata pelajaran, dan materi TIK.",
    firstLabel: "Kelas pengguna lab", fourthLabel: "Sesi hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: true,
    focusTitle: "Fokus laboratorium komputer", focusDesc: "Pantau jadwal sesi komputer hari ini dan materi pembelajaran berbasis teknologi.",
    shortcuts: [
      { label: "Jadwal sesi lab", href: "/guru/jadwal", desc: "Penggunaan laboratorium", icon: Monitor },
      { label: "Materi TIK", href: "/guru/materi", desc: "Bahan praktik komputer", icon: FileText },
      { label: "Mata pelajaran", href: "/guru/mata-pelajaran", desc: "Kelas pengguna lab", icon: BookOpen },
    ],
  },
  KEPALA_PERPUSTAKAAN: {
    title: "Ringkasan Kepala Perpustakaan", subtitle: "Literasi, mata pelajaran terkait, materi, dan publikasi kegiatan perpustakaan.",
    firstLabel: "Kelas tercatat", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: false,
    focusTitle: "Fokus perpustakaan & literasi", focusDesc: "Dukung budaya literasi melalui materi bacaan, kegiatan literasi, dan publikasi perpustakaan.",
    shortcuts: [
      { label: "Materi literasi", href: "/guru/materi", desc: "Bahan bacaan & literasi", icon: LibraryBig },
      { label: "Mata pelajaran", href: "/guru/mata-pelajaran", desc: "Kelas yang berkunjung", icon: BookOpen },
      { label: "Berita perpustakaan", href: "/guru/berita", desc: "Kegiatan literasi sekolah", icon: Newspaper },
    ],
  },
  OPERATOR: {
    title: "Ringkasan Operator Sekolah", subtitle: "Data dan publikasi sekolah: guru, siswa, jadwal, dan informasi situs.",
    firstLabel: "Kelas tercatat", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: true,
    focusTitle: "Fokus operator data", focusDesc: "Perbarui informasi yang tampil di situs (berita, pengumuman, jadwal) dan pastikan data ringkasan tetap sinkron.",
    shortcuts: [
      { label: "Berita sekolah", href: "/guru/berita", desc: "Tulis/perbarui berita", icon: Newspaper },
      { label: "Pengumuman", href: "/guru/pengumuman", desc: "Informasi resmi", icon: Megaphone },
      { label: "Pengaturan akun", href: "/guru/pengaturan", desc: "Profil & kata sandi Anda", icon: Settings },
    ],
  },
  TENAGA_KEPENDIDIKAN: {
    title: "Ringkasan Tenaga Kependidikan", subtitle: "Dukungan administrasi dan layanan informasi sekolah.",
    firstLabel: "Kelas tercatat", fourthLabel: "Jadwal hari ini", fourthValue: (s) => s.scheduleToday.length,
    showAttendance: false, showSchedule: true,
    focusTitle: "Fokus layanan tendik", focusDesc: "Bantu publikasi informasi sekolah dan dukungan administrasi harian dari dashboard ini.",
    shortcuts: [
      { label: "Pengumuman", href: "/guru/pengumuman", desc: "Informasi resmi sekolah", icon: Megaphone },
      { label: "Berita sekolah", href: "/guru/berita", desc: "Publikasi kegiatan", icon: Newspaper },
      { label: "Jadwal", href: "/guru/jadwal", desc: "Jadwal sekolah hari ini", icon: CalendarDays },
    ],
  },
};

function Inner() {
  const [sum, setSum] = useState<GuruSummary | null>(null); const [loading, setLoading] = useState(true);
  const session = useSessionProfile();
  const code = session?.activeCategoryCode ?? "GURU";
  const cfg = CONFIG[code] ?? CONFIG.GURU;
  const isGuru = code === "GURU" || !(code in CONFIG);
  useEffect(() => { fetchGuruSummary().then(setSum).finally(() => setLoading(false)); }, []);
  if (loading) return <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border bg-white p-8 text-sm text-muted-foreground"><span className="h-4 w-4 animate-spin rounded-full border-2 border-royal border-t-transparent" />Memuat…</div>;
  const a = sum?.attendance ?? { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  return (<div className="mx-auto max-w-6xl space-y-6">
    {!isSupabaseConfigured() && (<div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>Simulasi Fase 1.</strong> Backend belum dikonfigurasi di lingkungan ini; data contoh hanya untuk pengembangan.</div>)}

    {/* Peralihan satu tombol ke SiKANDA (tanpa layar SSO) */}
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">
      <p className="text-sm text-muted-foreground">Pindah ke aplikasi operasional sekolah tanpa login ulang.</p>
      <SikandaSwitch />
    </div>
    <div><h1 className="text-xl font-bold text-navy-deep">{cfg.title}</h1><p className="text-sm text-muted-foreground">{cfg.subtitle}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard icon={Layers} label={cfg.firstLabel} value={sum?.totalClasses ?? 0} tone="royal" />
      <StatCard icon={BookOpen} label="Mata pelajaran" value={sum?.totalSubjects ?? 0} tone="sky" />
      <StatCard icon={Users} label="Total siswa" value={sum?.totalStudents ?? 0} tone="orange" />
      <StatCard icon={isGuru ? ClipboardList : CalendarDays} label={cfg.fourthLabel} value={sum ? cfg.fourthValue(sum) : 0} tone="amber" />
    </div>
    {cfg.showAttendance && (
      <div className="grid gap-3 sm:grid-cols-4"><StatCard icon={CheckCircle2} label="Hadir" value={a.hadir} tone="emerald" /><StatCard icon={Thermometer} label="Sakit" value={a.sakit} tone="amber" /><StatCard icon={CalendarCheck} label="Izin" value={a.izin} tone="sky" /><StatCard icon={Ban} label="Alpa" value={a.alpa} tone="red" /></div>
    )}
    {cfg.showSchedule && (
      <Card className="border bg-white p-4"><div className="flex items-center justify-between"><h3 className="font-bold text-navy-deep flex items-center gap-2"><CalendarDays className="h-4 w-4 text-royal" /> {isGuru ? "Jadwal Mengajar Hari Ini" : "Jadwal Sekolah Hari Ini"}</h3><Link href="/guru/jadwal" className="text-sm font-semibold text-royal hover:underline">Lihat semua</Link></div>{(sum?.scheduleToday.length ?? 0) === 0 ? <p className="mt-2 text-sm text-muted-foreground">Tidak ada jadwal / belum disinkronkan.</p> : <ul className="mt-2 grid gap-1.5">{sum!.scheduleToday.map((s) => <li key={s.id} className="text-sm">{s.startTime} {s.subject} · {s.className} · {s.room}</li>)}</ul>}</Card>
    )}
    {cfg.focusTitle && (
      <Card className="theme-hero-band border-0 p-5 text-white shadow-xl shadow-navy-deep/20">
        <h2 className="flex items-center gap-2 text-lg font-bold"><GraduationCap className="h-5 w-5 text-cyan-soft" aria-hidden />{cfg.focusTitle}</h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-cyan-50/90">{cfg.focusDesc}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {cfg.shortcuts.map((sc) => (
            <Link key={sc.href} href={sc.href} className="group rounded-2xl bg-white/10 p-4 ring-1 ring-white/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/20 active:scale-[0.98]">
              <span className="flex items-center justify-between gap-2 font-semibold text-white"><span className="flex items-center gap-2"><sc.icon className="h-4 w-4 shrink-0 text-cyan-soft" aria-hidden />{sc.label}</span><ArrowRight className="h-4 w-4 shrink-0 text-cyan-soft transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              <span className="mt-1 block text-xs text-cyan-50/80">{sc.desc}</span>
            </Link>
          ))}
        </div>
      </Card>
    )}
    <Card className="flex flex-wrap items-center gap-2 border bg-white p-3 text-sm"><RefreshCw className="h-4 w-4 text-royal" /><span className="text-muted-foreground">Sistem terhubung:</span><span className={sum?.syncConnected ? "font-semibold text-emerald-700" : "font-semibold text-slate-600"}>{sum?.syncConnected ? "Terhubung" : "Belum terhubung"}</span></Card>
    {isGuru && (
      <div className="grid gap-3 sm:grid-cols-3">{cfg.shortcuts.map((sc) => <Link key={sc.href} href={sc.href} className="flex items-center justify-between rounded-2xl border border-royal/15 bg-gradient-to-r from-white to-cyan-soft/10 p-4 font-semibold text-navy-deep shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-royal/15"><span>{sc.label}</span><ArrowRight className="h-4 w-4 text-royal" /></Link>)}</div>
    )}
  </div>);
}
