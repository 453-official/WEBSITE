import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadSsoApp } from "@/lib/sso-app";
import { appAllowsSsoUser, getSsoUserContext } from "@/lib/sso-access";

/**
 * Pintu sekali klik dari dashboard portal ke E-PRESENSI (SiKANDA 45-3)
 * tanpa login kedua. Portal hanya memverifikasi sesi + kategori, lalu
 * meneruskan ke aplikasi dengan penanda `sso=quick`; aplikasi memulai
 * PKCE-nya sendiri, dan authorize portal langsung menerbitkan kode
 * karena sesi portal masih aktif. PKCE & penukaran kode tetap memakai
 * alur SSO yang sudah ada — tidak ada verifier yang ditempuh lewat URL.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const app = await loadSsoApp("78ecb84c-22c3-4ea7-bcd2-19e08c243532");
  if (!app) return NextResponse.json({ error: "Aplikasi tidak ditemukan." }, { status: 404 });

  const userSb = await createServerSupabase();
  const { data: { user } } = userSb ? await userSb.auth.getUser() : { data: { user: null } };
  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/api/sso/quick-login?app=epresensi", url));
  }

  const ctx = await getSsoUserContext(user.id);
  if (!appAllowsSsoUser(app, ctx)) {
    return NextResponse.json({ error: "Akun Anda tidak memiliki akses ke aplikasi ini." }, { status: 403 });
  }

  const back = new URL("https://453-official.github.io/SiKANDA-45-3/");
  back.searchParams.set("sso", "quick");
  return NextResponse.redirect(back);
}
