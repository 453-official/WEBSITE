"use client";

import { createClient } from "./client";

/** Hasil login Supabase; null = Supabase belum dikonfigurasi (mode simulasi). */
export type SignInResult = { error: string | null } | null;

export async function signInWithPassword(email: string, password: string, captchaToken?: string | null): Promise<SignInResult> {
  const sb = createClient();
  if (!sb) return null;
  const { error } = await sb.auth.signInWithPassword({
    email: email.trim(),
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  return { error: error ? translateAuthError(error.message) : null };
}

/** Ambil profil sesi aktif (server-verified) untuk routing peran. */
export async function fetchSession(): Promise<{ user: { id: string; email?: string; name?: string; role?: string; active?: boolean } | null } | null> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as { user: { id: string; email?: string; name?: string; role?: string; active?: boolean } | null };
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  const sb = createClient();
  if (sb) await sb.auth.signOut();
}

/** Keluar dari SEMUA sesi di semua perangkat (khusus kebutuhan Super Administrator). */
export async function signOutGlobal(): Promise<void> {
  const sb = createClient();
  if (sb) await sb.auth.signOut({ scope: "global" });
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("captcha")) return "Verifikasi CAPTCHA gagal atau kedaluwarsa. Selesaikan kembali verifikasi keamanan lalu coba lagi.";
  if (m.includes("invalid login credentials")) return "Email atau kata sandi salah, atau akun belum dibuat di Supabase.";
  if (m.includes("email not confirmed")) return "Email belum dikonfirmasi. Cek kotak masuk atau hubungi pihak sekolah.";
  if (m.includes("too many")) return "Terlalu banyak percobaan. Coba lagi beberapa saat.";
  if (m.includes("rate limit")) return "Terlalu banyak percobaan. Coba lagi beberapa saat.";
  return message;
}

/** Landing path per peran (sumber: profil server). */
export function landingForRole(role?: string): string {
  switch (role) {
    case "administrator":
    case "admin_pengelola":
      return "/admin";
    case "kepala_sekolah":
      return "/kepala-sekolah/dashboard";
    case "wali_kelas":
      return "/wali-kelas/dashboard";
    case "guru":
      return "/guru/dashboard";
    case "siswa":
      return "/siswa/dashboard";
    case "viewer":
    case "alumni":
      return "/akun";
    default:
      return "/login";
  }
}
