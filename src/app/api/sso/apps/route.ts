import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { appClientId, appRedirectUris, isSsoEnabled, loadAllSsoApps } from "@/lib/sso-app";
import { appAllowsSsoUser, getSsoUserContext } from "@/lib/sso-access";

/**
 * Daftar aplikasi Portal SSO untuk hub /sso. Pengguna login hanya
 * melihat aplikasi yang memang diizinkan kategorinya (peserta didik
 * tanpa izin aplikasi apa pun melihat daftar kosong secara otomatis).
 * Tamu (belum login) melihat daftar dengan allowed=false untuk tombol login.
 */
export async function GET() {
  const enabled = await isSsoEnabled();
  const allApps = enabled ? await loadAllSsoApps() : [];

  let userId: string | null = null;
  try {
    const userSb = await createServerSupabase();
    if (userSb) {
      const { data: { user } } = await userSb.auth.getUser();
      userId = user?.id ?? null;
    }
  } catch { /* tamu diperlakukan sebagai belum login */ }

  const ctx = userId ? await getSsoUserContext(userId) : null;
  const visible = ctx ? allApps.filter((a) => appAllowsSsoUser(a, ctx)) : allApps;

  return NextResponse.json({
    enabled,
    apps: visible.map((a) => ({
      id: a.id,
      client_id: appClientId(a),
      name: a.name ?? "Aplikasi",
      kind: a.kind ?? "web",
      status: a.status ?? "segera",
      description: a.config?.description ?? "",
      redirect_uris: appRedirectUris(a),
      url: a.config?.url ?? "",
      allowed: ctx ? appAllowsSsoUser(a, ctx) : false,
    })),
  });
}
