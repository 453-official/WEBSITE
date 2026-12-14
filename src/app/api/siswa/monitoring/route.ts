import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchEpresensiMonitoring } from "@/lib/epesensi-server";

/**
 * Monitoring siswa dari E-PRESENSI untuk sesi portal yang sedang login.
 *
 * Privasi per siswa (khusus akun peserta didik): endpoint ini HANYA
 * melayani akun yang profilnya tertaut ke student_id portal, dan data
 * E-PRESENSI wajib cocok NISN-nya dengan siswa tertaut tersebut. Akun
 * tanpa tautan siswa (atau NISN tidak cocok) selalu menerima
 * { linked: false } — ringkasan presensi tidak pernah tercampur antar-siswa.
 */
export async function GET() {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ linked: false }, { status: 200 });
  const {
    data: { user }
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ linked: false }, { status: 401 });

  const { data: profile } = await sb.from("profiles").select("student_id").eq("id", user.id).maybeSingle();
  const linkedStudentId = typeof (profile as { student_id?: unknown } | null)?.student_id === "string"
    ? ((profile as { student_id: string }).student_id.trim() || null)
    : null;
  if (!linkedStudentId) {
    return NextResponse.json({ linked: false, error: "Akun ini tidak tertaut ke data siswa." }, { status: 403 });
  }

  // NISN kanonis diambil dari master siswa portal (bukan dari profil).
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ linked: false }, { status: 200 });
  const { data: stu } = await admin.from("students").select("nisn,nis").eq("id", linkedStudentId).maybeSingle();
  const stuRow = (stu ?? {}) as Record<string, unknown>;
  const nisn = typeof stuRow.nisn === "string" && stuRow.nisn.trim() ? stuRow.nisn.trim() : null;
  const nis = typeof stuRow.nis === "string" && stuRow.nis.trim() ? stuRow.nis.trim() : null;
  const expectedNisn = nisn ?? nis;
  if (!expectedNisn) return NextResponse.json({ linked: false });

  const monitoring = await fetchEpresensiMonitoring(user.email ?? null, expectedNisn, expectedNisn);
  if (!monitoring) return NextResponse.json({ linked: false });
  return NextResponse.json({ linked: true, ...monitoring });
}
