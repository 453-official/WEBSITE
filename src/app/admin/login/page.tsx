"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, Lock, User, ShieldCheck, Loader2, CheckCircle2, HelpCircle, ArrowLeft, Globe } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signInWithPassword, fetchSession, landingForRole } from "@/lib/supabase/sign-in";
import { TurnstileWidget, turnstileEnabled } from "@/components/school/turnstile-widget";

// Mode simulasi (tanpa backend): peran tetap default; peran sungguhan
// ditentukan server (profil) — tidak ada pemilihan di browser.
type AdminRole = "administrator" | "admin_pengelola" | "kepala_sekolah";
const SIMULATED_DEFAULT_ROLE: AdminRole = "administrator";

export default function Page() {
  const router = useRouter();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // Catatan audit: field 2FA/captcha simulasi (hanya regex di browser) dihapus agar
  // tidak memberi kesan perlindungan palsu. CAPTCHA produksi (Turnstile) dan 2FA
  // memerlukan kunci/pembuatan dari administrator — lihat catatan di bawah form.
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [loginMode, setLoginMode] = useState<"real" | "simulated">("simulated");
  const configured = isSupabaseConfigured();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (account.trim().length < 3) { setState("error"); setError("ID/Username/Email admin wajib diisi (minimal 3 karakter)."); return; }
    if (password.length < 4) { setState("error"); setError("Kata sandi salah atau tidak valid."); return; }
    setState("submitting");
    if (configured) {
      if (turnstileEnabled() && !captchaToken) { setState("error"); setError("Selesaikan verifikasi keamanan (CAPTCHA) terlebih dahulu."); return; }
      // Fase 2: Supabase Auth nyata; peran ditentukan profil server + RLS/middleware.
      const res = await signInWithPassword(account, password, captchaToken);
      if (res?.error) {
        setState("error");
        setError(res.error);
        setCanSimulate(true);
        setCaptchaToken(null); setCaptchaReset((r) => r + 1);
        return;
      }
      const session = await fetchSession();
      const allowed = session?.user?.role === "administrator" || session?.user?.role === "admin_pengelola" || session?.user?.role === "kepala_sekolah";
      if (!session?.user || !allowed) {
        setState("error");
        setError("Akun ini tidak memiliki akses dashboard administrator.");
        if (session?.user) await fetch("/api/auth/session");
        return;
      }
      // Peran hanya dari profil server — tidak pernah dari pilihan browser.
      if (session.user.role === "administrator" || session.user.role === "admin_pengelola") {
        try { window.localStorage.setItem("smp453.admin.role", session.user.role); } catch {}
      }
      const userRole = session.user.role;
      setLoginMode("real");
      setState("success");
      setTimeout(() => { window.location.assign(landingForRole(userRole)); }, 700);
      return;
    }
    // Mode simulasi Fase 1.
    await new Promise((r) => setTimeout(r, 1000));
    if (account.trim().toLowerCase() === "salah") { setState("error"); setError("Kredensial salah: ID/Username/Email atau kata sandi tidak cocok."); return; }
    try { window.localStorage.setItem("smp453.admin.role", SIMULATED_DEFAULT_ROLE); } catch {}
    setLoginMode("simulated");
    setState("success");
    setTimeout(() => router.push("/admin"), 700);
  };

  return (
    <main className="grid min-h-screen w-full place-items-center bg-navy-deep px-4 py-10">
      <div className="w-full max-w-md">
        {/* Identitas sistem */}
        <div className="mb-6 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center overflow-hidden rounded-2xl bg-white p-1 shadow-lg"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={56} height={56} className="h-full w-full object-contain" /></span>
          <h1 className="mt-4 text-xl font-bold text-white">Dashboard Administrator</h1>
          <p className="mt-1 text-sm text-slate-300">Sistem Website Resmi SMP Empat Lima 3 Kedungpring</p>
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-cyan-soft"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Akses khusus administrator</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-7 shadow-xl">
          {configured ? (
            null
          ) : (
            <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi Fase 1.</strong> Belum terhubung backend; jangan masukkan kredensial sungguhan. Autentikasi + 2FA + RBAC Fase 2.</div>
          )}

          {state === "success" ? (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden /><p className="mt-2 font-bold text-emerald-900">{loginMode === "real" ? "Login berhasil" : "Login berhasil (simulasi)"}</p><p className="mt-1 text-sm text-emerald-800">Mengarahkan ke dashboard…</p></div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="grid gap-4">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-navy-deep">ID Admin / Username / Email</span>
                <span className="relative"><User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input autoComplete="username" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="admin / nama@example.invalid" className="w-full rounded-lg border px-9 py-2.5 outline-none focus:border-royal" aria-invalid={state === "error"} /></span>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-navy-deep">Kata sandi</span>
                <span className="relative"><Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-lg border px-9 py-2.5 pr-10 outline-none focus:border-royal" aria-invalid={state === "error"} /><button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-navy-deep">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span>
              </label>

              {/* Tanpa kontrol 2FA/captcha palsu: status keamanan yang sebenarnya dicantumkan apa adanya. */}
              <p className="rounded-lg bg-cream p-2.5 text-xs text-muted-foreground">Verifikasi dua langkah (2FA) Super Administrator diatur di Pengaturan Website dan berlaku otomatis setelah diaktifkan. CAPTCHA produksi (Cloudflare Turnstile) belum aktif pada deployment ini.</p>


              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              

              {configured && <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />}
              <button type="submit" disabled={state === "submitting"} className="inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-bold text-white hover:bg-royal/90 disabled:opacity-60">
                {state === "submitting" ? <><Loader2 className="h-4 w-4 animate-spin" /> Memproses…</> : <>Masuk</>}
              </button>

              {/* Single Sign-On */}
              <div className="relative my-1 text-center text-xs text-muted-foreground"><span className="bg-white px-2">atau</span><span className="absolute inset-x-0 top-1/2 -z-10 border-t" aria-hidden /></div>
              <button type="button" disabled title="SSO belum aktif — memerlukan konfigurasi OAuth administrator" className="inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold text-navy-deep hover:bg-cream disabled:opacity-60"><Globe className="h-4 w-4 text-royal" aria-hidden /> Masuk dengan SSO <span className="text-xs font-normal text-muted-foreground">(belum aktif)</span></button>

              <div className="flex items-center justify-between text-xs">
                <Link href="/admin/login/lupa-sandi" className="text-royal hover:underline">Lupa kata sandi?</Link>
                <span className="inline-flex items-center gap-1 text-muted-foreground"><HelpCircle className="h-3.5 w-3.5" /> Bantuan sistem</span>
              </div>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-slate-400"><Link href="/" className="inline-flex items-center gap-1.5 hover:text-white"><ArrowLeft className="h-4 w-4" /> Kembali ke website utama</Link></p>
      </div>
    </main>
  );
}
