import { createAdminSupabase } from "@/lib/supabase/admin";
import type { SsoAppRow } from "@/lib/sso-app";

/**
 * Otorisasi SSO per aplikasi: Super Administrator selalu boleh;
 * pengguna lain hanya bila kategorinya ada di allowed_categories
 * aplikasi (config registry), atau — bila aplikasi belum mengatur
 * daftar itu — bila ia staf (legacy guru/wali/kepala sekolah/admin).
 * Akun peserta didik/alumni secara bawaan tidak memiliki akses SSO
 * ke aplikasi operasional mana pun.
 */

export interface SsoUserContext {
  isSuperAdmin: boolean;
  profileRole: string;
  codes: Set<string>;
  legacies: Set<string>;
}

const STAFF_LEGACIES = new Set(["administrator", "admin_pengelola", "guru", "wali_kelas", "kepala_sekolah"]);

export async function getSsoUserContext(userId: string): Promise<SsoUserContext> {
  const ctx: SsoUserContext = { isSuperAdmin: false, profileRole: "", codes: new Set(), legacies: new Set() };
  const sb = createAdminSupabase();
  if (!sb) return ctx;
  const { data: profile } = await sb.from("profiles").select("role").eq("id", userId).maybeSingle();
  ctx.profileRole = String((profile as { role?: string } | null)?.role ?? "");
  if (ctx.profileRole) ctx.legacies.add(ctx.profileRole);

  const { data: rels } = await sb.from("user_categories").select("category_id").eq("user_id", userId).is("revoked_at", null);
  const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
  if (ids.length > 0) {
    const { data: cats } = await sb.from("access_categories").select("code,legacy_role,active").in("id", ids);
    for (const c of (cats ?? []) as { code?: string; legacy_role?: string; active?: boolean }[]) {
      if (c.active === false) continue;
      if (c.code) ctx.codes.add(String(c.code));
      if (c.legacy_role) ctx.legacies.add(String(c.legacy_role));
    }
  }
  ctx.isSuperAdmin = ctx.profileRole === "administrator" || ctx.legacies.has("administrator");
  return ctx;
}

/** Bolehkah pengguna ini SSO ke aplikasi tsb? Daftar izin menang; bawaan = khusus staf. */
export function appAllowsSsoUser(app: SsoAppRow, ctx: SsoUserContext): boolean {
  if (ctx.isSuperAdmin) return true;
  const allowedRaw = (app.config as { allowed_categories?: unknown } | null)?.allowed_categories;
  const allowed = Array.isArray(allowedRaw)
    ? allowedRaw.map((v) => String(v).trim()).filter(Boolean)
    : [];
  if (allowed.length > 0) {
    return allowed.some((a) => ctx.codes.has(a) || ctx.legacies.has(a));
  }
  if (STAFF_LEGACIES.has(ctx.profileRole)) return true;
  for (const legacy of ctx.legacies) {
    if (STAFF_LEGACIES.has(legacy)) return true;
  }
  return false;
}
