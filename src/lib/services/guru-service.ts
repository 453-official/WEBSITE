/**
 * Guru data service.
 * Bila login Supabase sungguhan, ringkasan diambil dari tugas yang dibuat
 * guru tersebut (created_by = auth.uid()) beserta kelas diampu dari tugas itu.
 * Kebijakan RLS membatasi sesuai peran. Tanpa sesi Supabase → simulasi.
 */
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPortalProfile, recapAttendance, todayName, hhmm } from "@/lib/services/portal-session";
import type { Guru, GuruSummary } from "@/types/guru";

const KEY = "smp453.guru.session";
export const SAMPLE_GURU: Guru = { id: "guru-sim-001", name: "Guru", photoUrl: null, username: "guru", subjects: [], classes: [], academicYear: "2026/2027", isSimulation: true };

export function getCurrentGuru(): Guru {
  if (typeof window !== "undefined") {
    try { const r = window.localStorage.getItem(KEY); if (r) return JSON.parse(r) as Guru; } catch { /* ignore */ }
  }
  return SAMPLE_GURU;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

export async function fetchGuruSummary(): Promise<GuruSummary> {
  if (isSupabaseConfigured()) {
    const profile = await getPortalProfile();
    const sb = createClient();
    if (profile && sb) {
      const { data: asg } = await sb.from("assignments").select("id,subject,class_id,title").eq("created_by", profile.userId);
      const myAssignments = (asg ?? []) as Row[];

      // Fase 2: penugasan resmi guru ke kelas (teacher_classes) digabung dengan
      // kelas dari tugas yang pernah dibuat — guru tetap terbaca walau belum membuat tugas.
      let teacherRow: Row | null = null;
      let assignedClasses: string[] = [];
      let assignedSubjects: string[] = [];
      try {
        const { data: tRow } = await sb.from("teachers").select("id,subject").eq("user_id", profile.userId).maybeSingle();
        teacherRow = (tRow ?? null) as Row | null;
        if (teacherRow?.id) {
          const { data: tc } = await sb.from("teacher_classes").select("class_id,subject").eq("teacher_id", str(teacherRow.id));
          assignedClasses = ((tc ?? []) as Row[]).map((r) => str(r.class_id)).filter(Boolean);
          assignedSubjects = ((tc ?? []) as Row[]).map((r) => str(r.subject)).filter(Boolean);
          if (str(teacherRow.subject)) assignedSubjects.push(str(teacherRow.subject));
        }
      } catch { /* tabel penghubung opsional selama masa transisi */ }

      const classIds = [...new Set([...assignedClasses, ...myAssignments.map((a) => str(a.class_id)).filter(Boolean)])];
      const subjects = [...new Set([...assignedSubjects, ...myAssignments.map((a) => str(a.subject)).filter(Boolean)])];

      let totalStudents = 0;
      if (classIds.length) {
        const { count } = await sb.from("students").select("*", { count: "exact", head: true }).in("class_id", classIds).eq("active", true);
        totalStudents = count ?? 0;
      }

      let assignmentsToGrade = 0;
      const myAssignmentIds = myAssignments.map((a) => str(a.id));
      if (myAssignmentIds.length) {
        const [{ data: subs }, { data: grd }] = await Promise.all([
          sb.from("submissions").select("student_id,assignment_id").in("assignment_id", myAssignmentIds),
          sb.from("grades").select("student_id,title").eq("recorded_by", profile.userId).in("subject", subjects.length ? subjects : ["__none__"]),
        ]);
        const gradedKeys = new Set(((grd ?? []) as Row[]).map((g) => `${str(g.student_id)}|${str(g.title)}`));
        const titleByAssignment = new Map(myAssignments.map((a) => [str(a.id), str(a.title)]));
        assignmentsToGrade = ((subs ?? []) as Row[]).filter((s2) => !gradedKeys.has(`${str(s2.student_id)}|${titleByAssignment.get(str(s2.assignment_id)) ?? ""}`)).length;
      }

      let attendance = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
      if (classIds.length) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const { data: att } = await sb.from("attendance").select("status").in("class_id", classIds).eq("date", todayStr);
        attendance = recapAttendance(((att ?? []) as Row[]).map((a) => str(a.status)));
      }

      let scheduleToday: GuruSummary["scheduleToday"] = [];
      if (classIds.length) {
        const [{ data: sched }, { data: clsRows }] = await Promise.all([
          sb.from("class_schedules").select("*").in("class_id", classIds).eq("day", todayName()).order("start_time", { ascending: true }),
          sb.from("classes").select("id,name").in("id", classIds),
        ]);
        const classNameById = new Map(((clsRows ?? []) as Row[]).map((c) => [str(c.id), str(c.name)]));
        const schedRows = ((sched ?? []) as Row[]).filter((r) => {
          if (!teacherRow?.id) return true;
          const tid = str(r.teacher_id);
          if (tid) return tid === str(teacherRow.id);
          return subjects.length === 0 || subjects.includes(str(r.subject));
        });
        scheduleToday = schedRows.map((r) => ({
          id: str(r.id),
          subject: str(r.subject),
          className: classNameById.get(str(r.class_id)) ?? "",
          day: str(r.day),
          startTime: hhmm(r.start_time),
          endTime: hhmm(r.end_time),
          room: str(r.room),
        }));
      }

      return {
        totalClasses: classIds.length,
        totalStudents,
        totalSubjects: subjects.length,
        attendance,
        assignmentsToGrade,
        scheduleToday,
        syncConnected: true,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  }
  if (!isSupabaseConfigured()) await new Promise((r) => setTimeout(r, 300));
  // Terkonfigurasi tanpa profil/penugasan: angka nol yang jujur (bukan contoh).
  return { totalClasses: 0, totalStudents: 0, totalSubjects: 0, attendance: { hadir: 0, sakit: 0, izin: 0, alpa: 0 }, assignmentsToGrade: 0, scheduleToday: [], syncConnected: false, lastSyncedAt: null };
}

export async function changeGuruPasswordSimulated(current: string, next: string, captchaToken?: string | null): Promise<{ ok: boolean; message: string }> {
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
