"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Loader2, CheckCircle2, Globe, LayoutGrid, ArrowRight } from "lucide-react";
import Image from "next/image";
import { SITE } from "@/lib/site";
import { USER_ROLES, type UserRole } from "@/types/roles";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signInWithPassword, fetchSession, landingForRole } from "@/lib/supabase/sign-in";
import { TurnstileWidget, turnstileEnabled } from "@/components/school/turnstile-widget";

type PortalApp = { name: string; description: string; status: "terhubung" | "segera"; url?: string };

// Halaman login utama hanya menawarkan peran pintu masuk portal.
// Kepala Sekolah, Wali Kelas, dan Admin dimasuki setelah login sebagai guru/tenaga
// kependidikan melalui dashboard bersama (beralaih kategori), bukan dari daftar ini.
const LOGIN_ROLE_IDS: UserRole[] = ["administrator", "guru", "siswa"];

// Aplikasi yang terhubung pada satu portal. Nama aplikasi resmi diisi administrator (Fase 2).
const PORTAL_APPS: PortalApp[] = [
  { name: `${SITE.shortName} — Website & CMS`, description: "Situs resmi & dashboard sekolah", status: "terhubung" },
  { name: "SiKANDA 45-3", description: "Sistem Informasi Kerja, Administrasi & Absensi", status: "terhubung", url: "https://453-official.github.io/SiKANDA-45-3/" },
];

export function PortalLogin({ apps, ssoEnabled = true }: { apps?: PortalApp[]; ssoEnabled?: boolean } = {}) {
  const portalApps: PortalApp[] = apps && apps.length ? apps : PORTAL_APPS;
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") || "";
  // Hanya izinkan tujuan internal (path relatif) agar aman dari open-redirect.
  const nextPath = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [role, setRole] = useState<UserRole>("siswa");
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [loginMode, setLoginMode] = useState<"real" | "simulated">("simulated");
  const configured = isSupabaseConfigured();

  const validate = () => {
    const e: { email?: string; password?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Masukkan email yang valid.";
    if (password.length < 4) e.password = "Kata sandi minimal 4 karakter.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setState("submitting");
    setError(null);
    if (configured) {
      if (turnstileEnabled() && !captchaToken) { setState("error"); setError("Selesaikan verifikasi keamanan (CAPTCHA) terlebih dahulu."); return; }
      // Fase 2: Supabase Auth nyata. Peran diambil dari profil server (bukan pilihan form).
      const res = await signInWithPassword(email, password, captchaToken);
      if (res?.error) {
        setState("error");
        setError(res.error);
        setCanSimulate(true);
        setCaptchaToken(null); setCaptchaReset((r) => r + 1);
        return;
      }
      const session = await fetchSession();
      if (!session?.user) {
        setState("error");
        setError("Login berhasil, tetapi profil peran belum tersedia. Pastikan skema & profil Supabase sudah diterapkan.");
        setCanSimulate(true);
        return;
      }
      const userRole = session.user.role;
      if (!userRole) {
        setState("error");
        setError("Login berhasil, tetapi peran profil tidak terbaca. Silakan coba lagi beberapa saat atau hubungi pihak sekolah.");
        setCanSimulate(true);
        return;
      }
      if (role === "administrator" || role === "admin_pengelola") {
        try { window.localStorage.setItem("smp453.admin.role", session.user.role === "admin_pengelola" ? "admin_pengelola" : "administrator"); } catch {}
      }
      setLoginMode("real");
      setState("success");
      // Kategori guru/tenaga kependidikan dimasuki dari dashboard bersama guru:
      // pengguna berkategori guru diarahkan ke sana dulu, lalu beralih kategori
      // melalui bilah kategori di dashboard atau menu profil akun.
      try {
        const meRes = await fetch("/api/category/me", { cache: "no-store" });
        const me = await meRes.json().catch(() => ({}));
        const cats = (me?.categories ?? []) as { code: string; label: string; dashboard_path: string; legacy_role?: string; isPrimary?: boolean }[];
        const guruCats = cats.filter((c) => c.legacy_role === "guru");
        // Jika datang dari alur SSO (next=/api/sso/authorize?... atau /sso), lanjutkan ke tujuan itu.
        if (nextPath) {
          // Satu kali login: tetapkan kategori aktif (guru diutamakan, selain itu
          // primary/pertama) lalu langsung kembali ke tujuan SSO. Pemilih kategori
          // tidak ditampilkan di tengah alur.
          const preferred = guruCats.length ? (guruCats.find((c) => c.isPrimary) ?? guruCats[0]) : (cats.find((c) => c.isPrimary) ?? cats[0]);
          if (preferred) {
            await fetch("/api/category/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: preferred.code }) }).catch(() => {});
          }
          window.location.assign(nextPath);
          return;
        }
        if (guruCats.length) {
          const primaryGuru = guruCats.find((c) => c.isPrimary) ?? guruCats[0];
          await fetch("/api/category/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: primaryGuru.code }) }).catch(() => {});
          window.location.assign("/guru/dashboard");
          return;
        }
        if (cats.length > 1) { window.location.assign("/pilih-kategori"); return; }
        if (cats.length === 1) {
          await fetch("/api/category/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: cats[0].code }) }).catch(() => {});
          window.location.assign(cats[0].dashboard_path);
          return;
        }
        if (userRole === "viewer" || userRole === "alumni") { window.location.assign(nextPath || "/akun"); return; }
      } catch { /* lanjut routing peran lama */ }
      setTimeout(() => { window.location.assign(nextPath || landingForRole(userRole)); }, 700);
      return;
    }
    // Mode simulasi Fase 1 (tanpa kredensial Supabase).
    await new Promise((r) => setTimeout(r, 900));
    setLoginMode("simulated");
    setState("success");
    const landing = USER_ROLES.find((r) => r.id === role)?.landing ?? "/siswa/dashboard";
    try { window.localStorage.setItem("smp453.admin.role", role === "admin_pengelola" ? "admin_pengelola" : "administrator"); } catch {}
    setTimeout(() => { if (nextPath) { window.location.assign(nextPath); } else { router.push(landing); } }, 800);
  };

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-[1.05fr_1fr]">
      {/* ===== Brand panel ===== */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-deep p-10 text-white lg:flex">
        <div aria-hidden className="absolute inset-0 grid-pattern opacity-30" />
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-royal/30 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-lg"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={48} height={48} className="h-full w-full object-contain" /></span>
            <div className="leading-tight"><p className="text-lg font-bold">SMP EMPAT LIMA 3</p><p className="text-xs uppercase tracking-[0.18em] text-cyan-soft">Kedungpring</p></div>
          </div>
          <h1 className="mt-10 text-3xl font-bold leading-tight">Portal Akun Terpadu</h1>
          <p className="mt-3 max-w-md text-slate-300">Satu akun untuk mengakses {SITE.shortName} dan aplikasi terhubung lainnya melalui satu portal.</p>

          <ul className="mt-8 grid gap-3">
            <li className="flex items-center gap-2.5 text-sm text-slate-200"><ShieldCheck className="h-4 w-4 text-cyan-soft" aria-hidden /> Autentikasi aman & terpusat</li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200"><LayoutGrid className="h-4 w-4 text-cyan-soft" aria-hidden /> Akses banyak aplikasi sekolah</li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200"><Globe className="h-4 w-4 text-cyan-soft" aria-hidden /> Single sign-on (SSO) — satu login untuk semua aplikasi</li>
          </ul>
        </div>

        {/* Portal apps */}
        <div className="relative mt-10">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-cyan-soft">Aplikasi di portal</p>
          <div className="grid gap-2">
            {portalApps.map((app) => {
              const inner = (
                <>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><LayoutGrid className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{app.name}</span><span className="block truncate text-xs text-slate-300">{app.description}</span></span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${app.status === "terhubung" ? "bg-emerald-400/20 text-emerald-200" : "bg-white/10 text-slate-300"}`}>{app.status === "terhubung" ? "Terhubung" : "Segera"}</span>
                </>
              );
              return app.url ? (
                <a key={app.name} href={app.url} target="_blank" rel="noopener noreferrer" className="glass-dark flex items-center gap-3 rounded-xl p-3 transition hover:bg-white/10">
                  {inner}
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                </a>
              ) : (
                <div key={app.name} className="glass-dark flex items-center gap-3 rounded-xl p-3">{inner}</div>
              );
            })}
          </div>
        </div>
        <p className="relative mt-6 text-xs text-slate-500">Satu akun portal untuk website, dashboard, dan aplikasi sekolah yang terhubung.</p>
      </aside>

      {/* ===== Login panel ===== */}
      <main className="flex items-center justify-center bg-cream px-4 py-12">
        <div className="w-full max-w-md">
          {/* mobile brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-white p-0.5"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={44} height={44} className="h-full w-full object-contain" /></span>
            <div className="leading-tight"><p className="font-bold text-navy-deep">SMP EMPAT LIMA 3 KEDUNGPRING</p><p className="text-xs uppercase tracking-wider text-royal">Portal Akun Terpadu</p></div>
          </div>

          <div className="rounded-2xl border bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold text-navy-deep">Masuk ke akun Anda</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Gunakan akun portal untuk mengakses aplikasi sekolah.</p>

            {/* SSO */}
            <div className="mt-5 grid gap-2">
              {ssoEnabled ? (
                <Link href="/sso" className="flex items-center justify-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold text-navy-deep transition hover:bg-cream hover:text-royal">
                  <Globe className="h-4 w-4 text-royal" aria-hidden /> Lanjutkan dengan Portal SSO
                </Link>
              ) : (
                <span aria-disabled="true" title="Login SSO dinonaktifkan oleh administrator" className="flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border bg-cream px-4 py-2.5 text-sm font-semibold text-muted-foreground">
                  <Globe className="h-4 w-4" aria-hidden /> Portal SSO (dinonaktifkan administrator)
                </span>
              )}
              <p className="text-center text-xs text-muted-foreground">atau masuk dengan email & kata sandi</p>
            </div>

            {state === "success" ? (
              <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden />
                <p className="mt-2 font-bold text-emerald-900">{loginMode === "real" ? "Masuk berhasil" : "Simulasi masuk berhasil"}</p>
                <p className="mt-1 text-sm text-emerald-800">{loginMode === "real" ? "Mengarahkan ke halaman Anda…" : "Mengarahkan sesuai peran… (simulasi Fase 1)"}</p>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-4">
                {configured ? (
                  null
                ) : (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi Fase 1.</strong> Belum terhubung ke backend. Jangan masukkan kata sandi sungguhan.</div>
                )}

                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-navy-deep">Email</span>
                  <span className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} placeholder="nama@example.invalid" className="w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 outline-none focus:border-royal aria-invalid:border-red-500" />
                  </span>
                  {errors.email && <span className="text-xs text-red-600" role="alert">{errors.email}</span>}
                </label>

                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-navy-deep">Kata sandi</span>
                  <span className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} placeholder="••••••••" className="w-full rounded-lg border bg-white py-2.5 pl-9 pr-10 outline-none focus:border-royal aria-invalid:border-red-500" />
                    <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-navy-deep">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </span>
                  {errors.password && <span className="text-xs text-red-600" role="alert">{errors.password}</span>}
                </label>

                <label className="grid gap-1.5 text-sm"><span className="font-medium text-navy-deep">Peran Anda <span className="text-xs font-normal text-muted-foreground">(satu portal; kategori Anda ditentukan server)</span></span>
                  <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="rounded-lg border bg-white px-3 py-2.5">{USER_ROLES.filter((r) => LOGIN_ROLE_IDS.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
                <p className="-mt-1 text-xs text-muted-foreground">{USER_ROLES.find((r) => r.id === role)?.description}</p>

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-royal" /> Ingat saya</label>
                  <Link href="/login/lupa-password" className="text-sm font-semibold text-royal hover:underline">Lupa kata sandi?</Link>
                </div>

                {state === "error" && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error ?? "Masuk gagal. Periksa email & kata sandi."}</p>}
                

                {configured && <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />}
                <button type="submit" disabled={state === "submitting"} className="inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-bold text-white transition hover:bg-royal/90 disabled:opacity-60">
                  {state === "submitting" ? <><Loader2 className="h-4 w-4 animate-spin" /> Memproses…</> : <>Masuk <ArrowRight className="h-4 w-4" /></>}
                </button>
              </form>
            )}

            <p className="mt-5 text-center text-sm text-muted-foreground">Belum memiliki akun? <Link href="/register" className="font-bold text-royal hover:underline">Daftar sekarang</Link></p>
            <p className="mt-2 text-center text-xs text-muted-foreground">Dengan masuk, Anda menyetujui kebijakan penggunaan portal sekolah. <Link href="/kontak" className="text-royal hover:underline">Butuh bantuan?</Link></p>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground"><Link href="/" className="inline-flex items-center gap-1.5 text-royal hover:underline">← Kembali ke website utama</Link></p>
        </div>
      </main>
    </div>
  );
}
