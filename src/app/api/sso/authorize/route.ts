import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerSupabase } from "@/lib/supabase/server";
import { signSsoToken } from "@/lib/sso";
import { appRedirectUris, isSsoEnabled, loadSsoApp } from "@/lib/sso-app";
import { appAllowsSsoUser, getSsoUserContext } from "@/lib/sso-access";
import { ACTIVE_CATEGORY_COOKIE } from "@/app/api/category/me/route";

/**
 * Portal SSO — langkah authorize (OIDC Authorization Code + PKCE).
 * Pengguna harus sudah login di portal; aplikasi meminta code_challenge
 * (S256) dan redirect_uri yang terdaftar, lalu diarahkan kembali membawa code.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientId = url.searchParams.get("client_id") ?? "";
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const challenge = url.searchParams.get("code_challenge") ?? "";
  const method = url.searchParams.get("code_challenge_method") ?? "S256";
  const scope = url.searchParams.get("scope") ?? "openid profile";

  const fail = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

  if (!(await isSsoEnabled())) return fail("Login SSO saat ini dinonaktifkan oleh administrator.", 403);

  if (!clientId || !redirectUri || !challenge) return fail("Parameter client_id, redirect_uri, dan code_challenge wajib diisi.");
  if (method !== "S256") return fail("code_challenge_method harus S256.");
  if (challenge.length < 43 || challenge.length > 128) return fail("code_challenge tidak valid.");

  const app = await loadSsoApp(clientId);
  if (!app) return fail("Aplikasi tidak terdaftar di portal.", 404);
  if (String(app.status ?? "") !== "terhubung") return fail("Aplikasi belum aktif/terhubung.", 403);
  if (!appRedirectUris(app).includes(redirectUri)) return fail("redirect_uri tidak cocok dengan yang terdaftar.", 403);

  const userSb = await createServerSupabase();
  const { data: { user } } = userSb ? await userSb.auth.getUser() : { data: { user: null } };
  if (!user) {
    const loginUrl = new URL("/login", url);
    // Kembalikan ke authorize (bukan /sso) agar alur PKCE tidak hilang setelah login.
    loginUrl.searchParams.set("next", url.pathname + url.search);
    return NextResponse.redirect(loginUrl);
  }

  const ssoCtx = await getSsoUserContext(user.id);
  if (!appAllowsSsoUser(app, ssoCtx)) {
    return fail("Akun Anda tidak memiliki akses SSO ke aplikasi ini.", 403);
  }

  // Kategori aktif portal ikut diklaim agar aplikasi terhubung memakai
  // kategori yang sama dengan yang sedang dipakai pengguna di portal.
  const primary = (await cookies()).get(ACTIVE_CATEGORY_COOKIE)?.value?.trim() || undefined;
  const code = signSsoToken(
    { sub: user.id, client_id: clientId, redirect_uri: redirectUri, code_challenge: challenge, scope, primary, purpose: "sso-code" },
    300,
  );
  const back = new URL(redirectUri);
  back.searchParams.set("code", code);
  if (state) back.searchParams.set("state", state);
  return NextResponse.redirect(back);
}
