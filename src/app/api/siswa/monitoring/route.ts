import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchEpresensiMonitoring } from "@/lib/epesensi-server";

/**
 * Monitoring siswa dari E-PRESENSI untuk sesi portal yang sedang login.
 * Memverifikasi sesi website dulu, lalu memetakan akun ke baris siswa
 * E-PRESENSI (portal_email, cadangan NISN) dan mengambil datanya di server.
 */
export async function GET() {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ linked: false }, { status: 200 });
  const {
    data: { user }
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ linked: false }, { status: 401 });

  let nisnHint: string | null = null;
  try {
    const { data: profile } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    const row = (profile ?? {}) as Record<string, unknown>;
    if (typeof row.nisn === "string" && row.nisn.trim()) nisnHint = row.nisn.trim();
    else if (typeof row.nis === "string" && row.nis.trim()) nisnHint = row.nis.trim();
  } catch {
    // Profil tak terbaca: tetap coba lewat email.
  }

  const monitoring = await fetchEpresensiMonitoring(user.email ?? null, nisnHint);
  if (!monitoring) return NextResponse.json({ linked: false });
  return NextResponse.json({ linked: true, ...monitoring });
}
