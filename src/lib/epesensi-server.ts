import { createClient } from "@supabase/supabase-js";

/**
 * Klien server-only ke proyek Supabase E-PRESENSI untuk monitoring siswa.
 * Kunci service role HANYA di env server hosting (EPRESENSI_SERVICE_ROLE_KEY),
 * tidak pernah diekspos ke browser. Tanpa kunci, monitoring tidak aktif dan
 * halaman siswa tetap memakai data portal seperti sebelumnya.
 */
export function createEpresensiAdmin() {
  const url = process.env.EPRESENSI_SUPABASE_URL ?? "https://przyzadovuauxyzotrpn.supabase.co";
  const key = process.env.EPRESENSI_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface EpresensiMonitoring {
  student: {
    id: string;
    name: string;
    nis: string | null;
    nisn: string | null;
    className: string;
    isActive: boolean;
  };
  attendance: { hadir: number; sakit: number; izin: number; alpa: number };
  recentAttendance: Array<{ date: string; time: string; status: string; session: string }>;
  grades: Array<{
    id: string;
    subject: string;
    title: string;
    kind: string;
    score: number;
    maxScore: number;
    date: string;
  }>;
  certificates: Array<{ id: string; number: string; achievement: string; issuedOn: string }>;
  activities: Array<{ id: string; activityName: string; kind: string; date: string; status: string }>;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

function mapGradeKind(kind: string): string {
  if (kind === "kuis") return "kuis";
  if (kind === "sumatif" || kind === "pts" || kind === "pas" || kind === "ujian") return "ujian";
  if (kind === "formatif") return "ulangan";
  return "tugas";
}

/**
 * Ambil data monitoring satu siswa dari E-PRESENSI berdasarkan email portal
 * (utama) atau NISN (cadangan). Null bila tidak tertaut / layanan belum disetel.
 */
export async function fetchEpresensiMonitoring(
  email: string | null,
  nisnHint?: string | null,
  expectedNisn?: string | null
): Promise<EpresensiMonitoring | null> {
  const ep = createEpresensiAdmin();
  if (!ep || (!email && !nisnHint)) return null;

  let student: Row | null = null;
  if (email) {
    const { data } = await ep.from("students").select("*").eq("portal_email", email).maybeSingle();
    student = (data ?? null) as Row | null;
  }
  if (!student && nisnHint) {
    const { data } = await ep.from("students").select("*").eq("nisn", nisnHint).maybeSingle();
    student = (data ?? null) as Row | null;
  }
  if (!student) return null;
  // Privasi per siswa: baris E-PRESENSI yang ditemukan lewat email WAJIB
  // cocok NISN-nya dengan siswa portal yang tertaut ke akun yang login.
  // Tanpa kecocokan ini, data bisa bocor ke akun lain yang emailnya sama.
  if (expectedNisn && str(student.nisn) !== expectedNisn) return null;

  const studentId = str(student.id);
  const [{ data: summary }, { data: recent }, { data: scores }, { data: certs }, { data: acts }, { data: cls }] =
    await Promise.all([
      ep.from("v_student_attendance_summary").select("*").eq("student_id", studentId).maybeSingle(),
      ep
        .from("attendance_records")
        .select("status,recorded_at,session_type")
        .eq("student_id", studentId)
        .order("recorded_at", { ascending: false })
        .limit(30),
      ep.from("v_student_scores").select("*").eq("student_id", studentId).order("assessed_on", { ascending: false }).limit(200),
      ep.from("v_student_certificates").select("*").eq("student_id", studentId).order("issued_on", { ascending: false }),
      ep.from("v_student_activities").select("*").eq("student_id", studentId).order("attendance_date", { ascending: false }).limit(50),
      student.class_id ? ep.from("classes").select("name").eq("id", str(student.class_id)).maybeSingle() : Promise.resolve({ data: null })
    ]);

  const sum = (summary ?? {}) as Row;
  const attendance = {
    hadir: num(sum.present_count) + num(sum.late_count),
    sakit: num(sum.sick_count),
    izin: num(sum.excused_count),
    alpa: num(sum.absent_count)
  };

  return {
    student: {
      id: studentId,
      name: str(student.full_name),
      nis: student.nis ? str(student.nis) : null,
      nisn: student.nisn ? str(student.nisn) : null,
      className: str((cls as Row | null)?.name),
      isActive: student.is_active !== false
    },
    attendance,
    recentAttendance: ((recent ?? []) as Row[]).map((r) => ({
      date: str(r.recorded_at).slice(0, 10),
      time: str(r.recorded_at).slice(11, 19),
      status: str(r.status),
      session: str(r.session_type)
    })),
    grades: ((scores ?? []) as Row[]).map((g) => ({
      id: str(g.score_id),
      subject: str(g.subject_name) || "-",
      title: str(g.title),
      kind: mapGradeKind(str(g.kind)),
      score: num(g.score),
      maxScore: num(g.max_score) || 100,
      date: str(g.assessed_on).slice(0, 10)
    })),
    certificates: ((certs ?? []) as Row[]).map((c) => ({
      id: str(c.certificate_id),
      number: str(c.number),
      achievement: str(c.achievement),
      issuedOn: str(c.issued_on)
    })),
    activities: ((acts ?? []) as Row[]).map((a) => ({
      id: str(a.attendance_id),
      activityName: str(a.activity_name),
      kind: str(a.activity_kind),
      date: str(a.attendance_date),
      status: str(a.status)
    }))
  };
}
