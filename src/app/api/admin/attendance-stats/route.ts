import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Statistik kehadiran E-PRESENSI untuk dashboard portal yang sudah login.
 * BUKAN publik: wajib sesi aktif berperan staf (administrator/admin
 * pengelola/guru). Sumber utama tabel attendance_records di database
 * bersama; bila masih kosong (data presensi masih di project E-PRESENSI),
 * dibaca dari view agregat public_dashboard_stats di project tersebut
 * memakai publishable key (client key publik, dilindungi RLS).
 */

const STAFF_ROLES = new Set(["administrator", "admin_pengelola", "guru", "wali_kelas", "kepala_sekolah"]);

function jakartaToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function nextDay(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  const userSb = await createServerSupabase();
  if (!userSb) return NextResponse.json({ error: "Sesi tidak tersedia." }, { status: 503 });
  const { data: { user } } = await userSb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const sb = createAdminSupabase();
  if (!sb) return NextResponse.json({ error: "Layanan database belum dikonfigurasi." }, { status: 503 });

  const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  const role = String((profile as { role?: string } | null)?.role ?? "");
  if (!profile || (profile as { active?: boolean }).active === false || !STAFF_ROLES.has(role)) {
    return NextResponse.json({ error: "Statistik kehadiran khusus pengguna staf yang login." }, { status: 403 });
  }

  const today = jakartaToday();

  // Jumlah siswa aktif selalu dari tabel bersama portal.
  const { count: activeStudents } = await sb
    .from("students")
    .select("id", { count: "exact", head: true })
    .eq("active", true);

  // Total catatan presensi di database bersama untuk memutuskan sumber.
  const { count: totalRecords } = await sb
    .from("attendance_records")
    .select("id", { count: "exact", head: true });

  if ((totalRecords ?? 0) > 0) {
    const { data: rows } = await sb
      .from("attendance_records")
      .select("status")
      .gte("recorded_at", `${today}T00:00:00+07:00`)
      .lt("recorded_at", `${nextDay(today)}T00:00:00+07:00`);
    const list = (rows ?? []) as { status?: string }[];
    return NextResponse.json({
      source: "portal",
      date: today,
      activeStudents: activeStudents ?? 0,
      presentToday: list.filter((r) => r.status === "present").length,
      lateToday: list.filter((r) => r.status === "late").length,
      absentToday: list.filter((r) => ["absent", "sick", "excused"].includes(String(r.status))).length,
    });
  }

  // Fallback: agregat E-PRESENSI (view publik hanya dibaca server di sini,
  // responsnya hanya diteruskan ke pengguna staf yang sudah login).
  const epUrl = process.env.NEXT_PUBLIC_EPRESENSI_SUPABASE_URL ?? "https://przyzadovuauxyzotrpn.supabase.co";
  const epKey =
    process.env.NEXT_PUBLIC_EPRESENSI_ANON_KEY ?? "sb_publishable_a-DXo0y0rbwELHxwnhBdpg_dbAdyX18";
  try {
    const ep = createClient(epUrl, epKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await ep.from("public_dashboard_stats").select("*").maybeSingle();
    if (!error && data) {
      const row = data as Record<string, unknown>;
      return NextResponse.json({
        source: "epresensi",
        date: today,
        activeStudents: Number(row.active_students ?? activeStudents ?? 0),
        presentToday: Number(row.present_today ?? 0),
        lateToday: Number(row.late_today ?? 0),
        absentToday: Number(row.absent_today ?? 0),
      });
    }
  } catch {
    /* lanjut ke respons kosong di bawah */
  }

  return NextResponse.json({
    source: "none",
    date: today,
    activeStudents: activeStudents ?? 0,
    presentToday: 0,
    lateToday: 0,
    absentToday: 0,
  });
}
