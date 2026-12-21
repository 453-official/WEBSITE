import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadQuickSsoApp } from "@/lib/sso-app";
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
  const app = await loadQuickSsoApp();
  if (!app) {
    return NextResponse.json(
      { error: "SiKANDA belum terdaftar di portal. Daftarkan aplikasinya di Admin → Aplikasi Terhubung (Portal SSO)." },
      { status: 404 },
    );
  }
  if (String(app.status ?? "") !== "terhubung") {
    return NextResponse.json(
      { error: `Aplikasi SiKANDA terdaftar tetapi statusnya "${app.status ?? "belum aktif"}". Ubah status menjadi "terhubung" di Admin → Aplikasi Terhubung.` },
      { status: 409 },
    );
  }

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
