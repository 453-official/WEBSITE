// ===== Student Portal types (Fase 1 simulasi; backend Fase 2) =====
export interface Student {
  id: string; // sesi pengguna aktif (user id)
  name: string;
  nis: string;
  nisn: string;
  className: string; // kelas
  academicYear: string; // tahun ajaran aktif
  photoUrl: string | null;
  homeroomTeacher?: string; // wali kelas
  isSimulation: boolean;
}

export interface ScheduleItem {
  id: string;
  subject: string;
  teacher: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
}

export type AttendanceKind = "hadir" | "sakit" | "izin" | "alpa";
export interface AttendanceRecap { hadir: number; sakit: number; izin: number; alpa: number; }

export type AssignmentStatus = "belum" | "dikumpulkan" | "terlambat" | "dinilai";
export interface Assignment {
  id: string;
  subjectId: string;
  subject: string;
  title: string;
  description?: string;
  assignedAt: string;
  deadline: string; // ISO
  status: AssignmentStatus; // status pengumpulan SISWA ini
  submittedAt?: string;
  grade?: number;
  maxScore?: number;
}

export interface Subject {
  id: string;
  name: string;
  teacher: string;
  room?: string;
  schedule?: string;
  materialsCount: number;
  assignmentsPending: number;
  quizzesCount: number;
}

export type GradeKind = "tugas" | "ulangan" | "ujian" | "kuis";
export interface Grade { id: string; subject: string; title: string; kind: GradeKind; score: number; maxScore: number; date: string; }

export interface ReportSummary { average: number; note?: string; homeroomNote?: string; }

export interface Announcement { id: string; title: string; body: string; date: string; scope: "sekolah" | "kelas"; }

export interface NotificationItem { id: string; title: string; body?: string; time: string; read: boolean; kind: "tugas" | "nilai" | "pengumuman" | "sistem"; }

export interface StudentMaterial { id: string; title: string; subject: string; description: string; fileUrl: string; fileName: string; createdAt: string }

export interface StudentCertificate { id: string; number: string; achievement: string; issuedOn: string }

export interface StudentActivityEntry { id: string; activityName: string; kind: string; date: string; status: string }

export interface StudentData {
  student: Student;
  scheduleToday: ScheduleItem[];
  attendance: AttendanceRecap;
  assignmentsPendingCount: number;
  subjects: Subject[];
  assignments: Assignment[];
  grades: Grade[];
  report: ReportSummary;
  announcements: Announcement[];
  notifications: NotificationItem[];
  materials?: StudentMaterial[];
  certificates?: StudentCertificate[];
  activities?: StudentActivityEntry[];
  loading?: boolean;
}
