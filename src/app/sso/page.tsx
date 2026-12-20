"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ExternalLink, Globe, LayoutGrid, Loader2, LogIn } from "lucide-react";
import { SITE } from "@/lib/site";
import { landingForRole } from "@/lib/supabase/sign-in";

interface SsoApp { id: string; client_id: string; name: string; kind: string; status: string; description: string; redirect_uris: string[]; url?: string }
interface SessionUser { id?: string; name?: string; role?: string; isSuperAdmin?: boolean; isRestrictedAdmin?: boolean }

function b64url(buf: Uint8Array): string {
  let bin = "";
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function startSsoLogin(app: SsoApp) {
  const redirectUri = app.redirect_uris[0];
  if (!redirectUri) return;
  const verifierBytes = new Uint8Array(48);
  crypto.getRandomValues(verifierBytes);
  const verifier = b64url(verifierBytes);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = b64url(new Uint8Array(digest));
  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  const state = b64url(stateBytes);
  try {
    sessionStorage.setItem(`sso:${app.client_id}`, JSON.stringify({ verifier, state }));
  } catch { /* penyimpanan sesi opsional */ }
  const url = new URL("/api/sso/authorize", window.location.origin);
  url.searchParams.set("client_id", app.client_id);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("scope", "openid profile");
  window.location.assign(url.toString());
}

/** Portal SSO: satu login untuk aplikasi sekolah yang terhubung. */
export default function Page() {
  const [apps, setApps] = useState<SsoApp[]>([]);
  const [ssoEnabled, setSsoEnabled] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [appsRes, sessionRes] = await Promise.all([
        fetch("/api/sso/apps", { cache: "no-store" }),
        fetch("/api/auth/session", { cache: "no-store" }),
      ]);
      const appsJson = (await appsRes.json().catch(() => ({}))) as { apps?: SsoApp[]; enabled?: boolean };
      setSsoEnabled(appsJson.enabled !== false);
      const sessionJson = (await sessionRes.json().catch(() => ({}))) as { user?: SessionUser | null };
      setApps(appsJson.apps ?? []);
      setUser(sessionJson.user ?? null);
    } catch { setError("Gagal memuat daftar aplikasi. Coba lagi."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [load]);

  const ownLanding = user ? landingForRole(user.role) : "/login";

  return (
    <main className="min-h-screen bg-cream px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-8 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border bg-white p-1 shadow"><Image src="/images/logo-sekolah.png" alt={`Logo ${SITE.name}`} width={64} height={64} className="h-full w-full object-contain" /></span>
          <h1 className="mt-4 text-2xl font-extrabold text-navy-deep [font-family:var(--font-heading)]">Portal SSO</h1>
          <p className="mt-1 text-sm text-muted-foreground">Satu akun portal untuk mengakses aplikasi sekolah yang terhubung — tanpa login berulang di tiap aplikasi.</p>
        </div>

        {loading ? (
          <p className="flex items-center justify-center gap-2 rounded-2xl border bg-white p-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memuat aplikasi…</p>
        ) : error ? (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">{error}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {!ssoEnabled && (
              <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-sm font-semibold text-amber-900">
                Login SSO saat ini <strong>dinonaktifkan oleh administrator</strong>. Aplikasi internal di bawah tetap dapat diakses dengan sesi portal Anda.
              </p>
            )}
            <section aria-label="Aplikasi sekolah terhubung" className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-navy-deep"><Globe className="h-5 w-5 text-royal" aria-hidden /> Aplikasi Sekolah</h2>
              <p className="mt-1 text-sm text-muted-foreground">Aplikasi pihak ketiga yang terdaftar di portal. Mengklik “Masuk dengan SSO” akan meminta persetujuan masuk satu kali melalui akun portal ini, lalu Anda dikembalikan ke aplikasi dengan kode sekali pakai yang aman (PKCE).</p>

              {!ssoEnabled ? (
                <p className="mt-3 rounded-xl bg-cream p-4 text-sm text-muted-foreground">Masuk SSO ke aplikasi eksternal tidak tersedia selama sakelar SSO nonaktif.</p>
              ) : apps.length === 0 ? (
                <p className="mt-3 rounded-xl bg-cream p-4 text-sm text-muted-foreground">Belum ada aplikasi eksternal yang terhubung. Administrator mendaftarkannya dari Admin → Aplikasi Terhubung (Portal SSO).</p>
              ) : (
                <ul className="mt-3 grid grid-cols-1 gap-2">
                  {apps.map((app) => {
                    const connected = app.status === "terhubung";
                    const canStart = connected && app.redirect_uris.length > 0;
                    return (
                      <li key={app.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-royal/10 text-royal"><LayoutGrid className="h-5 w-5" aria-hidden /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-navy-deep">{app.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{app.description || app.kind}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${connected ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{connected ? "Terhubung" : "Segera"}</span>
                        {(() => {
                          const appUrl = (app as { url?: string }).url || app.redirect_uris[0] || "";
                          // Siap SSO bila aplikasi terhubung dan punya redirect URI terdaftar (PKCE).
                          const ssoReady = canStart;
                          if (ssoReady) {
                            return user ? (
                              <button type="button" onClick={() => void startSsoLogin(app)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-royal px-3.5 py-2 text-sm font-bold text-white hover:bg-royal/90 active:scale-[0.98]">
                                Masuk dengan SSO <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                              </button>
                            ) : (
                              <Link href="/login?next=%2Fsso" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-royal px-3.5 py-2 text-sm font-bold text-white hover:bg-royal/90 active:scale-[0.98]">
                                <LogIn className="h-3.5 w-3.5" aria-hidden /> Login dulu
                              </Link>
                            );
                          }
                          if (connected && appUrl) {
                            return (
                              <a href={appUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-royal px-3.5 py-2 text-sm font-bold text-white hover:bg-royal/90 active:scale-[0.98]">
                                Buka aplikasi <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                              </a>
                            );
                          }
                          return null;
                        })()}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-label="Aplikasi internal sekolah" className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-navy-deep"><LayoutGrid className="h-5 w-5 text-royal" aria-hidden /> Aplikasi Internal Sekolah</h2>
              <p className="mt-1 text-sm text-muted-foreground">Website, dashboard admin, dan portal pengguna memakai sesi login yang sama — tidak perlu masuk lagi bila sesi masih aktif.</p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link href={ownLanding} className="flex items-center justify-between gap-2 rounded-xl border bg-cream px-4 py-3 font-semibold text-navy-deep transition hover:border-royal/40 hover:text-royal">
                  <span>{user ? `Dashboard saya${user.role ? ` (${user.role})` : ""}` : "Masuk Portal Akun"}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                </Link>
                <Link href="/" className="flex items-center justify-between gap-2 rounded-xl border bg-cream px-4 py-3 font-semibold text-navy-deep transition hover:border-royal/40 hover:text-royal">
                  <span>Website Sekolah</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                </Link>
              </div>
              {user && <p className="mt-3 text-xs text-muted-foreground">Masuk sebagai <strong className="text-navy-deep">{user.name ?? user.id}</strong>. Sesi berakhir otomatis bila tidak aktif.</p>}
            </section>

            <p className="text-center text-xs text-muted-foreground">Pengembang aplikasi sekolah: daftarkan aplikasi di Admin → Aplikasi Terhubung, lalu gunakan alur Authorization Code + PKCE pada `/api/sso/authorize` → `/api/sso/token` → `/api/sso/userinfo`.</p>
          </div>
        )}
      </div>
    </main>
  );
}
