import { NextResponse } from "next/server";

const CORS: Record<string,string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
function json(body: unknown, status = 200) { return NextResponse.json(body, { status, headers: CORS }); }

import { createHash } from "node:crypto";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { signSsoToken, verifySsoToken } from "@/lib/sso";
import { appClientId, isSsoEnabled, loadSsoApp } from "@/lib/sso-app";
import { orderCategoriesWithPrimary, resolvePrimaryCategory } from "@/lib/sso-access";

/**
 * Portal SSO — langkah token: menukar authorization code (+ PKCE verifier)
 * menjadi access token JWT HS256 untuk aplikasi pemohon (relying party).
 */
export async function POST(req: Request) {
  let body: { grant_type?: string; code?: string; client_id?: string; redirect_uri?: string; code_verifier?: string };
  try { body = (await req.json()) as typeof body; }
  catch { return json({ error: "Permintaan tidak valid." }, 400); }

  if (!(await isSsoEnabled())) return json({ error: "Login SSO saat ini dinonaktifkan oleh administrator." }, 403);

  if (body.grant_type !== "authorization_code") return json({ error: "grant_type harus authorization_code." }, 400);
  const code = String(body.code ?? "");
  const clientId = String(body.client_id ?? "");
  const redirectUri = String(body.redirect_uri ?? "");
  const verifier = String(body.code_verifier ?? "");
  if (!code || !clientId || !redirectUri || !verifier) {
    return json({ error: "code, client_id, redirect_uri, dan code_verifier wajib diisi." }, 400);
  }

  const payload = verifySsoToken<{ sub?: string; client_id?: string; redirect_uri?: string; code_challenge?: string; scope?: string; primary?: string; purpose?: string }>(code);
  if (!payload || payload.purpose !== "sso-code" || !payload.sub) {
    return json({ error: "Kode tidak valid atau kedaluwarsa." }, 400);
  }
  if (payload.client_id !== clientId) return json({ error: "client_id tidak cocok dengan kode." }, 400);
  if (payload.redirect_uri !== redirectUri) return json({ error: "redirect_uri tidak cocok dengan kode." }, 400);

  const computed = createHash("sha256").update(verifier).digest("base64url");
  if (!payload.code_challenge || computed !== payload.code_challenge) {
    return json({ error: "Verifikasi PKCE gagal." }, 400);
  }

  const app = await loadSsoApp(clientId);
  if (!app || String(app.status ?? "") !== "terhubung") {
    return json({ error: "Aplikasi tidak ditemukan atau tidak aktif." }, 403);
  }

  const sb = createAdminSupabase();
  const { data: profile } = sb
    ? await sb.from("profiles").select("name,email,role").eq("id", payload.sub).maybeSingle()
    : { data: null };
  let categories: string[] = [];
  let categoryRows: { code: string; isPrimary: boolean }[] = [];
  if (sb) {
    const { data: rels } = await sb.from("user_categories").select("category_id,is_primary").eq("user_id", payload.sub).is("revoked_at", null);
    const relRows = (rels ?? []) as { category_id?: string; is_primary?: boolean }[];
    const ids = relRows.map((r) => r.category_id).filter((x): x is string => Boolean(x));
    if (ids.length > 0) {
      const { data: cats } = await sb.from("access_categories").select("id,code").in("id", ids);
      const catRows = (cats ?? []) as { id?: string; code?: string }[];
      const codeById = new Map(catRows.map((c) => [String(c.id), String(c.code ?? "")]));
      categories = catRows.map((c) => String(c.code ?? "")).filter(Boolean);
      categoryRows = relRows
        .map((r) => ({ code: codeById.get(String(r.category_id)) ?? "", isPrimary: r.is_primary === true }))
        .filter((r) => r.code);
    }
  }
  // Kategori aktif dari kode (cookie portal) menang; tanpa itu pakai is_primary.
  const ordered = orderCategoriesWithPrimary(categories, resolvePrimaryCategory(payload.primary, categoryRows));
  categories = ordered.categories;
  const primary = ordered.primary;

  const issuer = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const accessToken = signSsoToken(
    {
      sub: payload.sub,
      email: (profile as { email?: string } | null)?.email ?? null,
      name: (profile as { name?: string } | null)?.name ?? null,
      role: (profile as { role?: string } | null)?.role ?? null,
      categories,
      primary,
      iss: issuer,
      aud: appClientId(app),
      purpose: "sso-access",
    },
    3600,
  );

  return json({ access_token: accessToken, token_type: "Bearer", expires_in: 3600, scope: payload.scope ?? "openid profile" });
}
