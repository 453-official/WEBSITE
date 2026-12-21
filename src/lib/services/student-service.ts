/**
 * Student data service.
 * Bila pengguna login Supabase sungguhan (profil terhubung student_id),
 * data diambil dari basis data (kebijakan RLS per siswa). Bila tidak,
 * jatuh ke data simulasi Fase 1 (localStorage) agar demo tetap berjalan.
 */
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPortalProfile, recapAttendance, activeAcademicYear, todayName, hhmm, type PortalProfile } from "@/lib/services/portal-session";
import type { Student, StudentData, AttendanceRecap, Assignment, Grade } from "@/types/student";

const CURRENT_STUDENT_KEY = "smp453.student.session";

export const SAMPLE_STUDENT: Student = {
  id: "student-sim-001",
  name: "Siswa",
  nis: "—",
  nisn: "—",
  className: "Kelas VIII (contoh)",
  academicYear: "2026/2027",
  photoUrl: null,
  homeroomTeacher: "—",
  isSimulation: true,
};

export function getCurrentStudent(): Student {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CURRENT_STUDENT_KEY);
      if (raw) return JSON.parse(raw) as Student;
    } catch { /* ignore */ }
  }
  return SAMPLE_STUDENT;
}

function mockDataFor(student: Student): StudentData {
  const scheduleToday = [
    { id: "sch1", subject: "Matematika", teacher: "[Guru]", day: "Senin", startTime: "07:30", endTime: "09:00", room: "[Ruang]" },
    { id: "sch2", subject: "Bahasa Indonesia", teacher: "[Guru]", day: "Senin", startTime: "09:15", endTime: "10:45", room: "[Ruang]" },
    { id: "sch3", subject: "IPA", teacher: "[Guru]", day: "Senin", startTime: "11:00", endTime: "12:30", room: "[Ruang]" },
  ].map((x) => ({ ...x }));
  const attendance: AttendanceRecap = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  const subjects = [
    { id: "matematika", name: "Matematika", teacher: "[Guru]", room: "[Ruang]", schedule: "Senin, Rabu", materialsCount: 0, assignmentsPending: 0, quizzesCount: 0 },
    { id: "bahasa-indonesia", name: "Bahasa Indonesia", teacher: "[Guru]", room: "[Ruang]", schedule: "Senin, Kamis", materialsCount: 0, assignmentsPending: 0, quizzesCount: 0 },
  ];
  return {
    student,
    scheduleToday,
    attendance,
    assignmentsPendingCount: 0,
    subjects,
    assignments: [],
    grades: [],
    report: { average: 0, note: "", homeroomNote: "" },
    announcements: [],
    notifications: [],
    materials: [],
  };
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

async function fetchRealStudentData(studentId: string, profileName: string): Promise<StudentData | null> {
  const sb = createClient();
  if (!sb) return null;
  const { data: stu, error } = await sb.from("students").select("*").eq("id", studentId).maybeSingle();
  if (error || !stu) return null;
  const s = stu as Row;
  const classId = str(s.class_id) || null;

  const [{ data: cls }, { data: att }, { data: asg }, { data: sub }, { data: grd }, { data: rep }, { data: anns }, { data: mat }] = await Promise.all([
    classId ? sb.from("classes").select("*").eq("id", classId).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("attendance").select("status").eq("student_id", studentId),
    classId ? sb.from("assignments").select("*").eq("class_id", classId).order("deadline", { ascending: true }) : Promise.resolve({ data: [] }),
    sb.from("submissions").select("*").eq("student_id", studentId),
    sb.from("grades").select("*").eq("student_id", studentId).order("date", { ascending: false }),
    sb.from("reports").select("*").eq("student_id", studentId).limit(1),
    sb.from("announcements").select("*").eq("status", "published").order("published_at", { ascending: false }).limit(10),
    classId ? sb.from("materials").select("*").eq("class_id", classId).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);

  const { data: sched } = classId
    ? await sb.from("class_schedules").select("*").eq("class_id", classId).order("start_time", { ascending: true })
    : { data: [] };
  const today = todayName();
  const scheduleToday = ((sched ?? []) as Row[])
    .filter((r) => str(r.day) === today)
    .map((r) => ({
      id: str(r.id),
      subject: str(r.subject),
      teacher: str(r.teacher_name),
      day: str(r.day),
      startTime: hhmm(r.start_time),
      endTime: hhmm(r.end_time),
      room: str(r.room),
    }));

  let homeroomTeacher = "";
  const homeroomTeacherId = str((cls as Row | null)?.homeroom_teacher_id);
  if (homeroomTeacherId) {
    const { data: t } = await sb.from("teachers").select("name").eq("id", homeroomTeacherId).maybeSingle();
    homeroomTeacher = str((t as Row | null)?.name);
  }
  const year = await activeAcademicYear(sb);

  const subByAssignment = new Map<string, Row>();
  for (const r of (sub ?? []) as Row[]) subByAssignment.set(str(r.assignment_id), r);
  const gradeRows = (grd ?? []) as Row[];
  const now = Date.now();

  const assignments: Assignment[] = ((asg ?? []) as Row[]).map((r) => {
    const submitted = subByAssignment.get(str(r.id));
    const linkedGrade = gradeRows.find((g) => str(g.title) === str(r.title) && str(g.subject) === str(r.subject));
    const deadlineMs = r.deadline ? new Date(str(r.deadline)).getTime() : NaN;
    const status: Assignment["status"] = linkedGrade ? "dinilai" : submitted ? "dikumpulkan" : !Number.isNaN(deadlineMs) && deadlineMs < now ? "terlambat" : "belum";
    return {
      id: str(r.id),
      subjectId: str(r.subject),
      subject: str(r.subject) || "-",
      title: str(r.title),
      description: str(r.description) || undefined,
      assignedAt: str(r.assigned_at),
      deadline: str(r.deadline),
      status,
      submittedAt: submitted ? str(submitted.submitted_at) || undefined : undefined,
      grade: linkedGrade ? num(linkedGrade.score) : undefined,
      maxScore: r.max_score != null ? num(r.max_score) : linkedGrade?.max_score != null ? num(linkedGrade.max_score) : undefined,
    };
  });

  const grades: Grade[] = gradeRows.map((g) => ({
    id: str(g.id),
    subject: str(g.subject) || "-",
    title: str(g.title),
    kind: (["tugas", "ulangan", "ujian", "kuis"].includes(str(g.kind)) ? str(g.kind) : "tugas") as Grade["kind"],
    score: num(g.score),
    maxScore: num(g.max_score) || 100,
    date: str(g.date).slice(0, 10),
  }));

  const matRows = ((mat ?? []) as Row[]);
  const teacherBySubject = new Map<string, string>();
  for (const r of ((sched ?? []) as Row[])) {
    const sn = str(r.subject); const tn = str(r.teacher_name);
    if (sn && tn && !teacherBySubject.has(sn)) teacherBySubject.set(sn, tn);
  }
  const subjectNames = [...new Set([...assignments.map((a) => a.subject), ...grades.map((g) => g.subject)])].filter(Boolean);
  const subjects = subjectNames.map((name) => ({
    id: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    teacher: teacherBySubject.get(name) ?? "",
    materialsCount: matRows.filter((m) => str(m.subject) === name).length,
    assignmentsPending: assignments.filter((a) => a.subject === name && (a.status === "belum" || a.status === "terlambat")).length,
    quizzesCount: grades.filter((g) => g.subject === name && g.kind !== "tugas").length,
  }));

  const reportRow = ((rep ?? [])[0] ?? null) as Row | null;

  const student: Student = {
    id: studentId,
    name: str(s.name) || profileName,
    nis: str(s.nis),
    nisn: str(s.nisn),
    className: str((cls as Row | null)?.name),
    academicYear: year,
    photoUrl: str(s.photo_url) || null,
    homeroomTeacher: homeroomTeacher || undefined,
    isSimulation: false,
  };

  // Monitoring E-PRESENSI: bila siswa tertaut, kehadiran & nilai asli dari
  // sistem presensi menggantikan data portal. Gagal/tidak tertaut -> data portal apa adanya.
  let epAttendance: AttendanceRecap | null = null;
  let epGrades: Grade[] | null = null;
  let epCertificates: StudentData["certificates"] = [];
  let epActivities: StudentData["activities"] = [];
  let epAverage: number | null = null;
  try {
    const res = await fetch("/api/siswa/monitoring", { cache: "no-store" });
    if (res.ok) {
      const mon = await res.json();
      if (mon?.linked) {
        epAttendance = mon.attendance ?? null;
        epGrades = Array.isArray(mon.grades) ? (mon.grades as Grade[]) : null;
        epCertificates = Array.isArray(mon.certificates) ? mon.certificates : [];
        epActivities = Array.isArray(mon.activities) ? mon.activities : [];
        if (Array.isArray(mon.grades) && mon.grades.length) {
          const pcts = (mon.grades as Grade[])
            .filter((g) => g.maxScore > 0)
            .map((g) => (g.score / g.maxScore) * 100);
          if (pcts.length) epAverage = Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 10) / 10;
        }
      }
    }
  } catch {
    // Monitoring E-PRESENSI opsional; data portal tetap dipakai bila gagal.
  }

  return {
    student,
    scheduleToday,
    attendance: epAttendance ?? recapAttendance(((att ?? []) as Row[]).map((r) => str(r.status))),
    assignmentsPendingCount: assignments.filter((a) => a.status === "belum" || a.status === "terlambat").length,
    subjects,
    assignments,
    grades: epGrades ?? grades,
    report: {
      average: epAverage ?? (reportRow ? num(reportRow.average) : 0),
      note: reportRow ? str(reportRow.note) || undefined : undefined,
      homeroomNote: reportRow ? str(reportRow.homeroom_note) || undefined : undefined,
    },
    announcements: ((anns ?? []) as Row[]).map((a) => ({
      id: str(a.id),
      title: str(a.title),
      body: str(a.content),
      date: str(a.published_at) || str(a.starts_at),
      scope: "sekolah" as const,
    })),
    notifications: [],
    materials: matRows.map((m) => ({
      id: str(m.id),
      title: str(m.title) || "Materi",
      subject: str(m.subject) || "-",
      description: str(m.description),
      fileUrl: str(m.file_url),
      fileName: str(m.file_name),
      createdAt: str(m.created_at),
    })),
    certificates: epCertificates,
    activities: epActivities
  };
}

/** Keadaan kosong yang jujur: sesi nyata, tetapi akun belum tertaut ke data siswa. */
function emptyStudentData(profile: PortalProfile | null): StudentData {
  const student: Student = {
    id: "",
    name: profile?.name ?? "",
    nis: "",
    nisn: "",
    className: "",
    academicYear: "",
    photoUrl: null,
    homeroomTeacher: undefined,
    isSimulation: false,
  };
  return {
    student,
    scheduleToday: [],
    attendance: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    assignmentsPendingCount: 0,
    subjects: [],
    assignments: [],
    grades: [],
    report: { average: 0, note: "", homeroomNote: "" },
    announcements: [],
    notifications: [],
    materials: [],
    certificates: [],
    activities: [],
  };
}

/** Mengambil data dashboard untuk SISWA SESI AKTIF (filter by id). */
export async function fetchStudentData(studentId?: string): Promise<StudentData> {
  if (isSupabaseConfigured()) {
    const profile = await getPortalProfile();
    if (profile?.studentId) {
      const real = await fetchRealStudentData(profile.studentId, profile.name);
      if (real) return real;
    }
    // Terkonfigurasi: hanya data diri sendiri; tanpa tautan → keadaan kosong jujur.
    return emptyStudentData(profile);
  }
  const student = getCurrentStudent();
  const id = studentId ?? student.id;
  await new Promise((r) => setTimeout(r, 300));
  const data = mockDataFor(student);
  return { ...data, student: { ...data.student, id } };
}

export async function changePasswordSimulated(current: string, next: string, captchaToken?: string | null): Promise<{ ok: boolean; message: string }> {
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
  return { ok: true, message: "Simulasi: kata sandi akan diubah pada backend Fase 2. Tidak ada data tersimpan." };
}
