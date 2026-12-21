/**
 * Wali Kelas data service.
 * Bila login Supabase sungguhan dan profil terhubung class_id, data kelas
 * binaan diambil dari basis data (RLS). Bila tidak, jatuh ke simulasi Fase 1.
 */
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPortalProfile, recapAttendance, activeAcademicYear, type PortalProfile } from "@/lib/services/portal-session";
import type { WaliKelas, WaliKelasData, HomeroomStudent, HomeroomNote } from "@/types/wali-kelas";

const KEY = "smp453.wali.session";

export const SAMPLE_WALI: WaliKelas = {
  id: "wali-sim-001",
  name: "Wali Kelas",
  photoUrl: null,
  username: "wali.kelas",
  className: "Kelas VIII (contoh)",
  academicYear: "2026/2027",
  isSimulation: true,
};

export function getCurrentWaliKelas(): WaliKelas {
  if (typeof window !== "undefined") {
    try { const raw = window.localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as WaliKelas; } catch { /* ignore */ }
  }
  return SAMPLE_WALI;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

async function fetchRealWaliData(classId: string, waliName: string, waliId: string, email: string | null): Promise<WaliKelasData | null> {
  const sb = createClient();
  if (!sb) return null;

  const { data: cls, error: clsErr } = await sb.from("classes").select("*").eq("id", classId).maybeSingle();
  if (clsErr || !cls) return null;
  const classRow = cls as Row;

  const [studentsRes, attRes, asgRes, notesRes, year] = await Promise.all([
    sb.from("students").select("*").eq("class_id", classId).eq("active", true).order("name", { ascending: true }),
    sb.from("attendance").select("*").eq("class_id", classId),
    sb.from("assignments").select("id").eq("class_id", classId),
    sb.from("homeroom_notes").select("*").eq("class_id", classId).order("created_at", { ascending: false }).limit(100),
    activeAcademicYear(sb),
  ]);

  const roster = (studentsRes.data ?? []) as Row[];
  const rosterIds = roster.map((s) => str(s.id));
  const attRows = (attRes.data ?? []) as Row[];
  const todayStr = new Date().toISOString().slice(0, 10);

  const submittedByStudent = new Map<string, number>();
  let tasksSubmittedTotal = 0;
  const assignmentIds = ((asgRes.data ?? []) as Row[]).map((a) => str(a.id));
  if (assignmentIds.length) {
    const { data: subs } = await sb.from("submissions").select("student_id,assignment_id").in("assignment_id", assignmentIds);
    for (const r of (subs ?? []) as Row[]) {
      tasksSubmittedTotal += 1;
      submittedByStudent.set(str(r.student_id), (submittedByStudent.get(str(r.student_id)) ?? 0) + 1);
    }
  }

  const gradesByStudent = new Map<string, number[]>();
  if (rosterIds.length) {
    const { data: grd } = await sb.from("grades").select("student_id,score").in("student_id", rosterIds);
    for (const g of (grd ?? []) as Row[]) {
      const arr = gradesByStudent.get(str(g.student_id)) ?? [];
      arr.push(num(g.score));
      gradesByStudent.set(str(g.student_id), arr);
    }
  }

  const notesCountByStudent = new Map<string, number>();
  const noteRows = (notesRes.data ?? []) as Row[];
  for (const n of noteRows) {
    if (str(n.student_id)) notesCountByStudent.set(str(n.student_id), (notesCountByStudent.get(str(n.student_id)) ?? 0) + 1);
  }

  const authorIds = [...new Set(noteRows.map((n) => str(n.author_id)).filter(Boolean))];
  const authorNames = new Map<string, string>();
  if (authorIds.length) {
    const { data: profs } = await sb.from("profiles").select("id,name").in("id", authorIds);
    for (const p of (profs ?? []) as Row[]) authorNames.set(str(p.id), str(p.name));
  }
  const studentNameById = new Map(roster.map((s) => [str(s.id), str(s.name)]));

  const students: HomeroomStudent[] = roster.map((s) => {
    const sid = str(s.id);
    const gradesArr = gradesByStudent.get(sid) ?? [];
    return {
      id: sid,
      name: str(s.name),
      nis: str(s.nis),
      nisn: str(s.nisn),
      photoUrl: str(s.photo_url) || null,
      attendance: recapAttendance(attRows.filter((a) => str(a.student_id) === sid).map((a) => str(a.status))),
      tasksSubmitted: submittedByStudent.get(sid) ?? 0,
      tasksTotal: assignmentIds.length,
      averageScore: gradesArr.length ? Math.round((gradesArr.reduce((a, b) => a + b, 0) / gradesArr.length) * 10) / 10 : null,
      notesCount: notesCountByStudent.get(sid) ?? 0,
    };
  });

  const notes: HomeroomNote[] = noteRows.map((n) => ({
    id: str(n.id),
    targetType: str(n.target_type) === "siswa" ? "siswa" : "kelas",
    targetId: str(n.student_id) || undefined,
    targetName: str(n.student_id) ? studentNameById.get(str(n.student_id)) : undefined,
    text: str(n.text),
    createdAt: str(n.created_at),
    author: authorNames.get(str(n.author_id)) ?? waliName,
  }));

  const { data: anns } = await sb.from("announcements").select("*").eq("status", "published").order("published_at", { ascending: false }).limit(10);

  const wali: WaliKelas = {
    id: waliId,
    name: waliName,
    photoUrl: null,
    username: email ? email.split("@")[0] : "",
    className: str(classRow.name),
    academicYear: year,
    isSimulation: false,
  };

  return {
    wali,
    className: wali.className,
    academicYear: year,
    students,
    attendanceToday: recapAttendance(attRows.filter((a) => str(a.date).slice(0, 10) === todayStr).map((a) => str(a.status))),
    attendancePeriod: recapAttendance(attRows.map((a) => str(a.status))),
    tasksSubmittedTotal,
    tasksTotalTotal: assignmentIds.length * Math.max(roster.length, 0) === 0 ? assignmentIds.length : assignmentIds.length,
    gradedStudents: students.filter((s) => s.averageScore != null).length,
    sync: { connected: true, lastSyncedAt: new Date().toISOString(), sourceApps: 1 },
    notes,
    announcements: ((anns ?? []) as Row[]).map((a) => ({ id: str(a.id), title: str(a.title), body: str(a.content), date: str(a.published_at) || str(a.starts_at) })),
    notificationsCount: 0,
  };
}

/** Keadaan kosong yang jujur: sesi nyata, tetapi belum ada kelas binaan/data. */
function emptyWaliData(profile: PortalProfile | null, waliId?: string): WaliKelasData {
  const wali: WaliKelas = {
    id: profile?.userId ?? waliId ?? "",
    name: profile?.name ?? "",
    photoUrl: null,
    username: profile?.email ? profile.email.split("@")[0] : "",
    className: "",
    academicYear: "",
    isSimulation: false,
  };
  return {
    wali,
    className: "",
    academicYear: "",
    students: [],
    attendanceToday: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    attendancePeriod: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    tasksSubmittedTotal: 0,
    tasksTotalTotal: 0,
    gradedStudents: 0,
    sync: { connected: false, lastSyncedAt: null, sourceApps: 0 },
    notes: [],
    announcements: [],
    notificationsCount: 0,
  };
}

export async function fetchWaliKelasData(waliId?: string): Promise<WaliKelasData> {
  if (isSupabaseConfigured()) {
    const profile = await getPortalProfile();
    if (profile) {
      let classId = profile.classId;
      if (!classId) {
        // Kelas binaan dari penugasan wali: guru ini adalah homeroom_teacher_id kelas tersebut.
        try {
          const sb = createClient();
          if (sb) {
            const { data: tRow } = await sb.from("teachers").select("id").eq("user_id", profile.userId).maybeSingle();
            if (tRow?.id) {
              const { data: clsRows } = await sb.from("classes").select("id").eq("homeroom_teacher_id", tRow.id).limit(1);
              classId = ((clsRows ?? [])[0] as { id?: string } | undefined)?.id ?? null;
            }
          }
        } catch { /* kelas belum tertaut */ }
      }
      if (classId) {
        const real = await fetchRealWaliData(classId, profile.name, profile.userId, profile.email);
        if (real) return real;
      }
    }
    // Terkonfigurasi: tampilkan keadaan kosong jujur, bukan data contoh.
    return emptyWaliData(profile, waliId);
  }
  const wali = getCurrentWaliKelas();
  await new Promise((r) => setTimeout(r, 300));
  const data: WaliKelasData = {
    wali,
    className: wali.className,
    academicYear: wali.academicYear,
    students: [],
    attendanceToday: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    attendancePeriod: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    tasksSubmittedTotal: 0,
    tasksTotalTotal: 0,
    gradedStudents: 0,
    sync: { connected: false, lastSyncedAt: null, sourceApps: 0 },
    notes: [],
    announcements: [],
    notificationsCount: 0,
  };
  return { ...data, wali: { ...data.wali, id: waliId ?? wali.id } };
}

export async function changeWaliPasswordSimulated(current: string, next: string, captchaToken?: string | null): Promise<{ ok: boolean; message: string }> {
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
  return { ok: false, message: "Simulasi: kata sandi akan diubah pada backend Fase 2. Tidak ada data tersimpan." };
}
