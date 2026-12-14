import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

const ROLES = ["administrator", "admin_pengelola", "kepala_sekolah", "wali_kelas", "guru", "siswa", "viewer"];

/**
 * Buat akun pengguna baru (Supabase Auth + profil).
 * Hanya administrator aktif yang boleh. Service-role hanya dipakai di server.
 */

export async function DELETE(req: Request) {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ error: "Supabase belum dikonfigurasi di server." }, { status: 503 });

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sesi tidak valid. Silakan login ulang." }, { status: 401 });

  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Kunci server (service role) belum dikonfigurasi." }, { status: 503 });

  const { data: profile } = await (admin ?? sb).from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  if (profile?.role !== "administrator" || profile?.active === false) {
    return NextResponse.json({ error: "Hanya Super Administrator aktif yang dapat menghapus akun." }, { status: 403 });
  }

  const b = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const targetId = String(b?.id ?? "").trim();
  if (!targetId) return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
  if (targetId === user.id) return NextResponse.json({ error: "Anda tidak dapat menghapus akun Anda sendiri." }, { status: 400 });

  const { data: target } = await admin
    .from("profiles")
    .select("id,name,email,role,active,student_id,master_ref_type,master_ref_id")
    .eq("id", targetId)
    .maybeSingle();
  if (!target) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });

  // Keamanan: jangan hapus akun yang masih aktif.
  if ((target as { active?: boolean }).active !== false) {
    return NextResponse.json({ error: "Akun ini masih berstatus aktif. Nonaktifkan terlebih dahulu (dan pastikan sudah tidak aktif/pindah sekolah) sebelum menghapus." }, { status: 409 });
  }
  // Jangan hapus Super Administrator lain lewat jalur ini.
  if ((target as { role?: string }).role === "administrator") {
    return NextResponse.json({ error: "Akun Super Administrator tidak dapat dihapus dari sini." }, { status: 409 });
  }

  // Tolak jika masih tertaut ke data induk yang masih AKTIF / masih terbaca sebagai aktif di sekolah.
  const refType = String((target as { master_ref_type?: string | null }).master_ref_type ?? "");
  const refId = String((target as { master_ref_id?: string | null }).master_ref_id ?? "");
  const studentId = String((target as { student_id?: string | null }).student_id ?? "");

  if (refType === "student" && refId) {
    const { data: s } = await admin.from("students").select("id,is_active").eq("id", refId).maybeSingle();
    if (s && (s as { is_active?: boolean }).is_active === true) {
      return NextResponse.json({ error: "Tidak dapat dihapus: akun ini masih terhubung ke data siswa yang berstatus AKTIF di data induk sekolah. Hapus hanya bila siswa sudah tidak aktif/pindah sekolah." }, { status: 409 });
    }
  }
  if (refType === "teacher" && refId) {
    const { data: t } = await admin.from("teachers").select("id,is_active").eq("id", refId).maybeSingle();
    if (t && (t as { is_active?: boolean }).is_active === true) {
      return NextResponse.json({ error: "Tidak dapat dihapus: akun ini masih terhubung ke data guru/tendik yang berstatus AKTIF di data induk sekolah. Hapus hanya bila guru/tendik sudah tidak aktif/pindah." }, { status: 409 });
    }
  }
  // Keterkaitan langsung portal siswa (student_id) yang masih aktif.
  if (studentId) {
    const { data: s2 } = await admin.from("students").select("id,is_active").eq("id", studentId).maybeSingle();
    if (s2 && (s2 as { is_active?: boolean }).is_active === true) {
      return NextResponse.json({ error: "Tidak dapat dihapus: akun ini masih terhubung ke data siswa aktif. Nonaktifkan/pindahkan data siswa terlebih dahulu." }, { status: 409 });
    }
  }
  // Keterkaitan guru lewat user_id.
  const { data: tLink } = await admin.from("teachers").select("id,is_active").eq("user_id", targetId).maybeSingle();
  if (tLink && (tLink as { is_active?: boolean }).is_active === true) {
    return NextResponse.json({ error: "Tidak dapat dihapus: akun ini masih terhubung ke data guru/tendik aktif. Nonaktifkan/pindahkan data guru terlebih dahulu." }, { status: 409 });
  }

  // Catat audit sebelum relasi target dinetralkan (skema 0001: actor/action/entity/entity_id/meta).
  const nil = () => {};
  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "delete_user_account",
    entity: "profile",
    entity_id: targetId,
    meta: { deleted_name: (target as { name?: string }).name ?? null, deleted_email: (target as { email?: string | null }).email ?? null, deleted_role: (target as { role?: string }).role ?? null, target_user_id: targetId },
  } as never).then(nil, nil);

  // Lepas / netralkan relasi agar penghapusan akun tidak terblokir FK profil.
  // (best-effort; tabel/kolom yang tidak ada diabaikan)
  const detach: Promise<unknown>[] = [];
  detach.push(Promise.resolve(admin.from("user_categories").delete().eq("user_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("user_categories").update({ granted_by: null }).eq("granted_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("push_subscriptions").delete().eq("user_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("user_verifications").delete().eq("user_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("user_verifications").update({ actor_id: null }).eq("actor_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("teachers").update({ user_id: null }).eq("user_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("news").update({ author_id: null }).eq("author_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("news").update({ reviewer_id: null }).eq("reviewer_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("news").update({ scored_by: null }).eq("scored_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("attendance").update({ recorded_by: null }).eq("recorded_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("assignments").update({ created_by: null }).eq("created_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("grades").update({ recorded_by: null }).eq("recorded_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("homeroom_notes").update({ author_id: null }).eq("author_id", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("media").update({ uploaded_by: null }).eq("uploaded_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("materials").update({ created_by: null }).eq("created_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("quizzes").update({ created_by: null }).eq("created_by", targetId).then(nil, nil)));
  detach.push(Promise.resolve(admin.from("audit_logs").update({ actor_id: null }).eq("actor_id", targetId).then(nil, nil)));
  await Promise.all(detach);

  // Hapus akun auth terlebih dulu (profiles.id cascade ke auth.users). Profil sudah dilepas FK-nya.
  const { error: delErr } = await admin.auth.admin.deleteUser(targetId);
  if (delErr) {
    // Fallback: coba hapus profil bila akun auth gagal dihapus.
    await admin.from("profiles").delete().eq("id", targetId).then(nil, nil);
    return NextResponse.json({ error: `Gagal menghapus akun login: ${delErr.message}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true, deleted: { id: targetId, name: (target as { name?: string }).name ?? null, email: (target as { email?: string | null }).email ?? null } });
}
export async function POST(req: Request) {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ error: "Supabase belum dikonfigurasi di server." }, { status: 503 });

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sesi tidak valid. Silakan login ulang." }, { status: 401 });

  const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  if (profile?.role !== "administrator" || profile?.active === false) {
    return NextResponse.json({ error: "Hanya administrator aktif yang dapat membuat akun." }, { status: 403 });
  }

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const name = String(b?.name ?? "").trim();
  const email = String(b?.email ?? "").trim().toLowerCase();
  const password = String(b?.password ?? "");
  const role = String(b?.role ?? "viewer");

  if (name.length < 2) return NextResponse.json({ error: "Nama wajib diisi (minimal 2 karakter)." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
  if (role === "administrator") {
    if (!(password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password))) {
      return NextResponse.json({ error: "Kata sandi Super Administrator minimal 12 karakter dengan huruf besar, huruf kecil, dan angka." }, { status: 400 });
    }
  } else if (password.length < 8) {
    return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
  }
  if (!ROLES.includes(role)) return NextResponse.json({ error: "Peran tidak dikenal." }, { status: 400 });

  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Kunci server (service role) belum dikonfigurasi." }, { status: 503 });

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error) return NextResponse.json({ error: `Gagal membuat akun: ${error.message}` }, { status: 400 });

  const id = created.user.id;
  const { error: pErr } = await admin.from("profiles").insert({ id, name, email, role, active: true });
  if (pErr) {
    await admin.auth.admin.deleteUser(id).catch(() => undefined);
    return NextResponse.json({ error: `Akun dibuat tetapi profil gagal disimpan: ${pErr.message}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true, user: { id, name, email, role } });
}
