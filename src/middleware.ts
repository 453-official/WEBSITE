import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/env";
import { isAdminPengelolaPath } from "@/types/roles";
import { findPageAccessEntry, resolveEffectiveVisibility, sanitizePageAccessSettings, type PageVisibility } from "@/lib/access-registry";

/**
 * Guard server-side (aktif hanya bila:
 *  - Supabase dikonfigurasi (key sb_publishable_...), DAN
 *  - NEXT_PUBLIC_AUTH_ENFORCE === "true" (aktifkan setelah skema+akun siap).
 * Sebelum itu → mode simulasi Fase 1 tetap berjalan.
 */
const ENFORCE = process.env.NEXT_PUBLIC_AUTH_ENFORCE === "true";

const ALL_ROLES = ["administrator", "admin_pengelola", "kepala_sekolah", "wali_kelas", "guru", "siswa", "alumni", "viewer"];
const PROTECTED: { prefix: string; login: string; roles: string[] }[] = [
  { prefix: "/admin", login: "/admin/login", roles: ["administrator", "admin_pengelola", "kepala_sekolah"] },
  { prefix: "/siswa", login: "/login", roles: ["siswa", "alumni"] },
  { prefix: "/wali-kelas", login: "/wali-kelas/login", roles: ["wali_kelas"] },
  { prefix: "/kepala-sekolah", login: "/kepala-sekolah/login", roles: ["kepala_sekolah"] },
  { prefix: "/guru", login: "/guru/login", roles: ["guru"] },
  { prefix: "/akun", login: "/login", roles: ALL_ROLES },
  { prefix: "/pilih-kategori", login: "/login", roles: ALL_ROLES },
];

/**
 * Mode pemeliharaan (site_settings.maintenance_mode): bila aktif, halaman publik
 * dialihkan (rewrite) ke /maintenance; area admin/login/API dikecualikan dan
 * Super Administrator tetap dapat melihat situs penuh. Hasil dicek per 30 detik.
 */
interface SiteAccessCache { at: number; maintenance: boolean; overrides: Record<string, PageVisibility> }
let siteAccessCache: SiteAccessCache | null = null;

/**
 * Baca mode pemeliharaan + override visibilitas halaman (site_settings.data)
 * dalam satu query yang di-cache 30 detik. Override hanya untuk entri
 * registry yang memang boleh diubah; nilai lain dibuang oleh sanitizer.
 */
async function getSiteAccess(): Promise<{ maintenance: boolean; overrides: Record<string, PageVisibility> }> {
  const now = Date.now();
  if (siteAccessCache && now - siteAccessCache.at < 30_000) {
    return { maintenance: siteAccessCache.maintenance, overrides: siteAccessCache.overrides };
  }
  try {
    const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, { cookies: { getAll: () => [], setAll: () => {} } });
    const { data, error } = await sb.from("site_settings").select("maintenance_mode,data").limit(1);
    if (error) return siteAccessCache ? { maintenance: siteAccessCache.maintenance, overrides: siteAccessCache.overrides } : { maintenance: false, overrides: {} };
    const row = ((data ?? [])[0] ?? null) as { maintenance_mode?: boolean; data?: Record<string, unknown> } | null;
    const overrides = sanitizePageAccessSettings({ overrides: row?.data?.pageAccessOverrides }).overrides;
    const value = { at: now, maintenance: Boolean(row?.maintenance_mode), overrides };
    siteAccessCache = value;
    return { maintenance: value.maintenance, overrides: value.overrides };
  } catch {
    return siteAccessCache ? { maintenance: siteAccessCache.maintenance, overrides: siteAccessCache.overrides } : { maintenance: false, overrides: {} };
  }
}


async function isSuperAdminRequest(req: NextRequest): Promise<boolean> {
  try {
    const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return false;
    const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
    return (profile as { role?: string } | null)?.role === "administrator" && (profile as { active?: boolean } | null)?.active !== false;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  const nextWithPath = () => NextResponse.next({ request: { headers: requestHeaders } });

  if (isSupabaseConfigured()) {
    const exempt =
      pathname.startsWith("/api/") ||
      pathname.startsWith("/admin") ||
      pathname.includes("/login") ||
      pathname.startsWith("/auth/") ||
      pathname.startsWith("/maintenance") ||
      pathname.startsWith("/_next/") ||
      /\.[a-z0-9]+$/i.test(pathname);
    if (!exempt) {
      const siteAccess = await getSiteAccess();
      if (siteAccess.maintenance && !(await isSuperAdminRequest(req))) {
        return NextResponse.rewrite(new URL("/maintenance", req.url));
      }
      // Override Super Administrator: halaman yang secara default publik dapat
      // dijadikan privat per rute tanpa mengubah kode. Halaman privat bawaan
      // tidak pernah dapat dipublikasikan lewat override (sanitizer + registry).
      const entry = findPageAccessEntry(pathname);
      if (entry?.visibility === "public" && resolveEffectiveVisibility(pathname, siteAccess.overrides) === "private") {
        const gateSb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} },
        });
        const { data: { user } } = await gateSb.auth.getUser();
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
        if (!user) return NextResponse.redirect(loginUrl);
        const { data: profile } = await gateSb.from("profiles").select("active").eq("id", user.id).maybeSingle();
        if ((profile as { active?: boolean } | null)?.active === false) return NextResponse.redirect(loginUrl);
      }
    }
  }

  if (!ENFORCE || !isSupabaseConfigured()) return nextWithPath();
  if (pathname.includes("/login") || pathname.startsWith("/auth/")) return nextWithPath();

  const rule = PROTECTED.find((p) => pathname === p.prefix || pathname.startsWith(p.prefix + "/"));
  if (!rule) return nextWithPath();

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (items) => items.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
    },
  });

  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    const url = new URL(rule.login, req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  if (profile?.active === false) return NextResponse.redirect(new URL(rule.login, req.url));
  // Fail-closed untuk area admin: sesi tanpa profil/role tidak lolos hanya karena
  // pemeriksaan role di bawah dilewati bila role kosong. Portal lain tidak diubah
  // (akun baru multi-kategori bisa saja belum mempunyai role utama).
  if (rule.prefix === "/admin" && !profile?.role) {
    const url = new URL(rule.login, req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (profile?.role && !rule.roles.includes(profile.role)) {
    // Pengguna multi-kategori: kategori aktif (cookie) yang masih ditetapkan
    // administrator dapat membuka dashboard kategorinya sendiri.
    const code = req.cookies.get("smp453_active_category")?.value;
    let allowedByCategory = false;
    if (code) {
      const { data: cat } = await sb.from("access_categories").select("legacy_role,active").eq("code", code).maybeSingle();
      if (cat?.active && rule.roles.includes(String(cat.legacy_role))) {
        const { data: cats } = await sb.from("access_categories").select("id").eq("code", code).maybeSingle();
        if (cats?.id) {
          const { data: rel } = await sb
            .from("user_categories")
            .select("id")
            .eq("user_id", user.id)
            .eq("category_id", cats.id)
            .is("revoked_at", null)
            .maybeSingle();
          allowedByCategory = Boolean(rel);
        }
      }
    }
    if (!allowedByCategory) return NextResponse.redirect(new URL(rule.login, req.url));
  }
  // Admin terbatas ditentukan dari profil ATAU kategori akses yang ditetapkan:
  // akun guru berkategori Admin tetap hanya boleh membuka halaman whitelist konten.
  if (rule.prefix === "/admin") {
    let effectiveSuper = profile?.role === "administrator";
    let effectiveRestricted = profile?.role === "admin_pengelola";
    if (!effectiveSuper) {
      const { data: rels } = await sb.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
      const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
      if (ids.length > 0) {
        const { data: cats } = await sb.from("access_categories").select("legacy_role,active").in("id", ids);
        const legacyRoles = (((cats ?? []) as { legacy_role?: string; active?: boolean }[]).filter((c) => c.active !== false).map((c) => String(c.legacy_role ?? "")));
        if (legacyRoles.includes("administrator")) effectiveSuper = true;
        else if (legacyRoles.includes("admin_pengelola")) effectiveRestricted = true;
      }
    }
    if (!effectiveSuper && effectiveRestricted && !isAdminPengelolaPath(pathname)) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    // Keamanan tingkat lanjut: Super Administrator dengan 2FA terdaftar wajib
    // lolos tantangan kode (AAL2) sebelum membuka area admin mana pun.
    if (effectiveSuper && pathname !== "/admin/mfa-challenge") {
      try {
        const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
          const url = new URL("/admin/mfa-challenge", req.url);
          url.searchParams.set("next", pathname);
          return NextResponse.redirect(url);
        }
      } catch { /* bila pemeriksaan AAL gagal, jangan blokir seluruh admin */ }
    }
  }
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|xml|txt)$).*)"] };
