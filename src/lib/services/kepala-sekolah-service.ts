/**
 * Kepala Sekolah data service.
 * Bila login Supabase sungguhan, ringkasan sekolah dihitung dari basis data
 * (siswa aktif, GTY di tabel teachers, wali dari profiles, kehadiran, nilai).
 * Tanpa sesi Supabase → simulasi dengan angka resmi statis.
 */
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPortalProfile, recapAttendance, activeAcademicYear, type PortalProfile } from "@/lib/services/portal-session";
import { STUDENT_STATS, totalStudents } from "@/lib/data/students";
import { GTY_COUNT } from "@/lib/data/gty";
import type { KepalaData, Headmaster, ClassPerformance } from "@/types/kepala-sekolah";

const KEY = "smp453.kepala.session";
export const SAMPLE_KEPALA: Headmaster = { id: "kepala-sim-001", name: "Drs. H. SAFIUDDIN", photoUrl: null, username: "kepala.sekolah", title: "Kepala Sekolah", academicYear: "2026/2027", isSimulation: true };

export function getCurrentKepala(): Headmaster {
  if (typeof window !== "undefined") {
    try { const r = window.localStorage.getItem(KEY); if (r) return JSON.parse(r) as Headmaster; } catch { /* ignore */ }
  }
  return SAMPLE_KEPALA;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

async function fetchRealKepalaData(profileName: string, userId: string): Promise<KepalaData | null> {
  const sb = createClient();
  if (!sb) return null;

  const [studentsRes, teachersRes, waliRes, classesRes, attRes, gradesRes, reportsRes, year] = await Promise.all([
    sb.from("students").select("id,class_id,active"),
    sb.from("teachers").select("id").eq("is_gty", true),
    sb.from("profiles").select("id").eq("role", "wali_kelas"),
    sb.from("classes").select("*"),
    sb.from("attendance").select("*"),
    sb.from("grades").select("score"),
    sb.from("reports").select("completion"),
    activeAcademicYear(sb),
  ]);

  const students = (studentsRes.data ?? []) as Row[];
  const activeStudents = students.filter((s) => s.active !== false);
  const classes = (classesRes.data ?? []) as Row[];
  const attRows = (attRes.data ?? []) as Row[];
  const todayStr = new Date().toISOString().slice(0, 10);

  const countByClass = new Map<string, number>();
  for (const s of activeStudents) countByClass.set(str(s.class_id), (countByClass.get(str(s.class_id)) ?? 0) + 1);

  // Nama wali per kelas dari profil wali (class_id cocok)
  const { data: waliProfiles } = await sb.from("profiles").select("name,class_id").eq("role", "wali_kelas");
  const waliNameByClass = new Map<string, string>();
  for (const p of (waliProfiles ?? []) as Row[]) if (str(p.class_id)) waliNameByClass.set(str(p.class_id), str(p.name));

  // Tugas per kelas + pengumpulan
  const { data: asgAll } = await sb.from("assignments").select("id,class_id");
  const assignments = (asgAll ?? []) as Row[];
  const tasksByClass = new Map<string, number>();
  for (const a of assignments) tasksByClass.set(str(a.class_id), (tasksByClass.get(str(a.class_id)) ?? 0) + 1);
  const submittedByClass = new Map<string, number>();
  if (assignments.length) {
    const { data: subs } = await sb.from("submissions").select("assignment_id");
    const classByAssignment = new Map(assignments.map((a) => [str(a.id), str(a.class_id)]));
    for (const s2 of (subs ?? []) as Row[]) {
      const cid = classByAssignment.get(str(s2.assignment_id)) ?? "";
      if (cid) submittedByClass.set(cid, (submittedByClass.get(cid) ?? 0) + 1);
    }
  }

  // Rata-rata nilai per kelas (lewat siswa di kelas)
  const classByStudent = new Map(activeStudents.map((s) => [str(s.id), str(s.class_id)]));
  const { data: gradesAll } = await sb.from("grades").select("student_id,score");
  const scoreSumByClass = new Map<string, { sum: number; n: number }>();
  for (const g of (gradesAll ?? []) as Row[]) {
    const cid = classByStudent.get(str(g.student_id)) ?? "";
    if (!cid) continue;
    const cur = scoreSumByClass.get(cid) ?? { sum: 0, n: 0 };
    cur.sum += num(g.score); cur.n += 1;
    scoreSumByClass.set(cid, cur);
  }

  const classPerformances: ClassPerformance[] = classes.map((c) => {
    const cid = str(c.id);
    const sc = scoreSumByClass.get(cid);
    return {
      id: cid,
      className: str(c.name),
      studentCount: countByClass.get(cid) ?? 0,
      attendance: recapAttendance(attRows.filter((a) => str(a.class_id) === cid).map((a) => str(a.status))),
      tasksSubmitted: submittedByClass.get(cid) ?? 0,
      tasksTotal: tasksByClass.get(cid) ?? 0,
      avgScore: sc && sc.n ? Math.round((sc.sum / sc.n) * 10) / 10 : null,
      reportCompletion: 0,
      waliKelasName: waliNameByClass.get(cid) ?? null,
      homeroomNote: null,
    };
  });

  const gradeRows = (gradesRes.data ?? []) as Row[];
  const academicAvg = gradeRows.length ? Math.round((gradeRows.reduce((a, g) => a + num(g.score), 0) / gradeRows.length) * 10) / 10 : null;
  const reportRows = (reportsRes.data ?? []) as Row[];
  const reportCompletion = reportRows.length && activeStudents.length
    ? Math.min(1, reportRows.length / activeStudents.length)
    : 0;

  const { data: anns } = await sb.from("announcements").select("*").eq("status", "published").order("published_at", { ascending: false }).limit(10);
  const { data: notes } = await sb.from("homeroom_notes").select("*").order("created_at", { ascending: false }).limit(10);

  const headmaster: Headmaster = {
    id: userId,
    name: profileName || "Kepala Sekolah",
    photoUrl: null,
    username: "kepala.sekolah",
    title: "Kepala Sekolah",
    academicYear: year,
    isSimulation: false,
  };

  return {
    headmaster,
    academicYear: year,
    period: year ? `TP ${year}` : "",
    totalStudents: activeStudents.length,
    guruCount: (teachersRes.data ?? []).length,
    waliKelasCount: (waliRes.data ?? []).length,
    attendanceToday: recapAttendance(attRows.filter((a) => str(a.date).slice(0, 10) === todayStr).map((a) => str(a.status))),
    attendancePeriod: recapAttendance(attRows.map((a) => str(a.status))),
    academicAvg,
    reportCompletion,
    classes: classPerformances,
    sync: { connected: true, lastSyncedAt: new Date().toISOString(), sourceApps: 1 },
    announcements: ((anns ?? []) as Row[]).map((a) => ({ id: str(a.id), title: str(a.title), body: str(a.content), date: str(a.published_at) || str(a.starts_at), audience: "sekolah" as const })),
    leadershipNotes: ((notes ?? []) as Row[]).map((n) => ({ id: str(n.id), title: "Catatan wali kelas", body: str(n.text), createdAt: str(n.created_at), target: str(n.class_id) })),
    notificationsCount: 0,
  };
}

/** Keadaan kosong yang jujur: sesi nyata, tetapi ringkasan sekolah belum tersedia. */
function emptyKepalaData(profile: PortalProfile | null): KepalaData {
  const headmaster: Headmaster = {
    id: profile?.userId ?? "",
    name: profile?.name ?? "",
    photoUrl: null,
    username: profile?.email ? profile.email.split("@")[0] : "",
    title: "Kepala Sekolah",
    academicYear: "",
    isSimulation: false,
  };
  return {
    headmaster,
    academicYear: "",
    period: "",
    totalStudents: 0,
    guruCount: 0,
    waliKelasCount: 0,
    attendanceToday: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    attendancePeriod: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    academicAvg: null,
    reportCompletion: 0,
    classes: [],
    sync: { connected: false, lastSyncedAt: null, sourceApps: 0 },
    announcements: [],
    leadershipNotes: [],
    notificationsCount: 0,
  };
}

export async function fetchKepalaData(): Promise<KepalaData> {
  if (isSupabaseConfigured()) {
    const profile = await getPortalProfile();
    if (profile && (profile.role === "kepala_sekolah" || profile.role === "administrator")) {
      const real = await fetchRealKepalaData(profile.name, profile.userId);
      if (real) return real;
    }
    // Terkonfigurasi: keadaan kosong jujur, bukan angka contoh.
    return emptyKepalaData(profile);
  }
  const h = getCurrentKepala();
  await new Promise((r) => setTimeout(r, 300));
  const total = totalStudents(STUDENT_STATS) ?? 0;
  return {
    headmaster: h,
    academicYear: h.academicYear,
    period: "Semester 1 · TP " + h.academicYear,
    totalStudents: total,
    guruCount: GTY_COUNT,
    waliKelasCount: 0,
    attendanceToday: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    attendancePeriod: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    academicAvg: null,
    reportCompletion: 0,
    classes: [],
    sync: { connected: false, lastSyncedAt: null, sourceApps: 0 },
    announcements: [],
    leadershipNotes: [],
    notificationsCount: 0,
  };
}

export async function changeKepalaPasswordSimulated(current: string, next: string, captchaToken?: string | null): Promise<{ ok: boolean; message: string }> {
  if (next.length < 8) return { ok: false, message: "Kata sandi baru minimal 8 karakter." };
  if (isSupabaseConfigured()) {
    const sb = createClient();
    if (sb) {
      const { data: { user } } = await sb.auth.getUser();
      if (user?.email) {
        const re = await sb.auth.signInWithPassword({ email: user.email, password: current, options: captchaToken ? { captchaToken } : undefined });
        if (re.error) return { ok: false, message: "Kata sandi saat ini salah." };
        const up = await sb.auth.updateUser({ password: next });
        if (up.error) return { ok: false, message: up.error.message };
        return { ok: true, message: "Kata sandi berhasil diubah." };
      }
    }
  }
  return { ok: false, message: "Simulasi: kata sandi akan diubah pada backend Fase 2." };
}
