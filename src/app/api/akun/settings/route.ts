import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { rateLimited } from "@/lib/rate-limit";

/**
 * Pengaturan akun milik sendiri (semua peran):
 * nomor WhatsApp, email login, bidang guru, dan kata sandi baru dapat diubah.
 * Nama asli & ID pengguna (NUPTK/NISN) terkunci dari database induk sekolah.
 * Perubahan email mengikuti konfirmasi Supabase (email login berganti
 * setelah tautan konfirmasi pada email baru dibuka, bila mode aman aktif).
 */
export async function POST(req: Request) {
  if (rateLimited(req, "akun-settings", 10)) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi beberapa saat lagi." }, { status: 429 });
  }
  const serverSb = await createServerSupabase();
  if (!serverSb) return NextResponse.json({ error: "Sesi tidak tersedia." }, { status: 503 });
  const { data: { user } } = await serverSb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  let body: { whatsapp?: unknown; password?: unknown; subjects?: unknown; email?: unknown; avatarUrl?: unknown };
  try { body = (await req.json()) as { whatsapp?: unknown; password?: unknown; subjects?: unknown; email?: unknown; avatarUrl?: unknown }; }
  catch { return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 }); }

  const hasAvatar = body.avatarUrl !== undefined;
  let avatarNorm: string | null = null;
  if (hasAvatar && body.avatarUrl !== null) {
    const raw = String(body.avatarUrl ?? "").trim();
    let ok = false;
    try {
      const u = new URL(raw);
      ok = u.protocol === "https:" && u.pathname.includes("/storage/v1/object/public/") && raw.length <= 1000;
    } catch { ok = false; }
    if (!ok) return NextResponse.json({ error: "URL foto profil tidak valid." }, { status: 400 });
    avatarNorm = raw;
  }
  if (hasAvatar) {
    // Foto profil Super Administrator dikunci oleh sistem.
    const { data: profRow } = await serverSb.from("profiles").select("role").eq("id", user.id).maybeSingle();
    let effectiveSuper = (profRow as { role?: string } | null)?.role === "administrator";
    if (!effectiveSuper) {
      const sb2 = createAdminSupabase();
      if (sb2) {
        const { data: rels } = await sb2.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
        const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
        if (ids.length > 0) {
          const { data: cats } = await sb2.from("access_categories").select("legacy_role,active").in("id", ids);
          effectiveSuper = ((cats ?? []) as { legacy_role?: string; active?: boolean }[]).some((c) => c.active !== false && String(c.legacy_role ?? "") === "administrator");
        }
      }
    }
    if (effectiveSuper) return NextResponse.json({ error: "Foto profil Super Administrator dikunci oleh sistem." }, { status: 403 });
  }
  const hasWhatsapp = body.whatsapp !== undefined;
  const hasSubjects = body.subjects !== undefined;
  const hasPassword = typeof body.password === "string" && body.password.trim() !== "";
  const newEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const hasEmail = newEmail !== "" && newEmail !== (user.email ?? "").toLowerCase();
  if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return NextResponse.json({ error: "Alamat email baru tidak valid." }, { status: 400 });
  }
  if (!hasWhatsapp && !hasSubjects && !hasPassword && !hasEmail && !hasAvatar) return NextResponse.json({ error: "Tidak ada perubahan untuk disimpan." }, { status: 400 });

  let whatsappNorm: string | null | undefined;
  if (hasWhatsapp) {
    whatsappNorm = String(body.whatsapp ?? "").trim() || null;
    if (whatsappNorm && !/^\+?[0-9\s\-()]{8,18}$/.test(whatsappNorm)) {
      return NextResponse.json({ error: "Nomor WhatsApp tidak valid. Gunakan 8–16 digit, boleh diawali +." }, { status: 400 });
    }
  }

  if (hasWhatsapp || hasSubjects || hasAvatar) {
    const sb = createAdminSupabase();
    if (!sb) return NextResponse.json({ error: "Layanan akun belum dikonfigurasi." }, { status: 503 });
    const patch: Record<string, unknown> = {};
    if (hasWhatsapp) patch.whatsapp = whatsappNorm;
    if (hasSubjects) patch.teaching_subjects = String(body.subjects ?? "").trim().slice(0, 200) || null;
    if (hasAvatar) patch.avatar_url = avatarNorm;
    const { error } = await sb.from("profiles").update(patch).eq("id", user.id);
    if (error) return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 500 });
  }

  if (hasPassword) {
    const password = String(body.password);
    if (password.length < 8) return NextResponse.json({ error: "Kata sandi baru minimal 8 karakter." }, { status: 400 });
    // Super Administrator: kata sandi kuat wajib (prioritas keamanan tertinggi).
    const { data: pwProf } = await serverSb.from("profiles").select("role").eq("id", user.id).maybeSingle();
    let pwSuper = (pwProf as { role?: string } | null)?.role === "administrator";
    if (!pwSuper) {
      const sb2 = createAdminSupabase();
      if (sb2) {
        const { data: rels } = await sb2.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
        const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
        if (ids.length > 0) {
          const { data: cats } = await sb2.from("access_categories").select("legacy_role,active").in("id", ids);
          pwSuper = ((cats ?? []) as { legacy_role?: string; active?: boolean }[]).some((c) => c.active !== false && String(c.legacy_role ?? "") === "administrator");
        }
      }
    }
    if (pwSuper && !(password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password))) {
      return NextResponse.json({ error: "Kata sandi Super Administrator minimal 12 karakter dengan huruf besar, huruf kecil, dan angka." }, { status: 400 });
    }
    const { error } = await serverSb.auth.updateUser({ password });
    if (error) return NextResponse.json({ error: "Gagal mengganti kata sandi. Coba lagi beberapa saat." }, { status: 400 });
  }

  let emailPending = false;
  if (hasEmail) {
    const sb = createAdminSupabase();
    if (sb) {
      const { data: taken } = await sb.from("profiles").select("id").eq("email", newEmail).neq("id", user.id).maybeSingle();
      if (taken) return NextResponse.json({ error: "Email tersebut sudah digunakan akun lain." }, { status: 409 });
    }
    const { data: updated, error: emailErr } = await serverSb.auth.updateUser({ email: newEmail });
    if (emailErr) return NextResponse.json({ error: "Gagal mengajukan perubahan email. Coba lagi beberapa saat." }, { status: 400 });
    emailPending = String((updated.user as { email?: string } | undefined)?.email ?? "") !== newEmail;
    if (!emailPending && sb) {
      await sb.from("profiles").update({ email: newEmail }).eq("id", user.id).then(() => {}, () => {});
    }
  }

  return NextResponse.json({ ok: true, emailPending });
}
