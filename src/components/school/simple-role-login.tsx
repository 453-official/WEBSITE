"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, Lock, User, Loader2, CheckCircle2, HelpCircle, ArrowLeft, type LucideIcon } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signInWithPassword, fetchSession, landingForRole } from "@/lib/supabase/sign-in";
import { TurnstileWidget, turnstileEnabled } from "@/components/school/turnstile-widget";

export function SimpleRoleLogin({ roleLabel, roleIcon: RoleIcon, redirectTo, storageKey, session, helpHref, accent }: { roleLabel: string; roleIcon: LucideIcon; redirectTo: string; storageKey?: string; session?: Record<string, unknown>; helpHref?: string; accent?: string }) {
  const router = useRouter(); const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [show, setShow] = useState(false); const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle"); const [error, setError] = useState<string | null>(null); const [captchaToken, setCaptchaToken] = useState<string | null>(null); const [captchaReset, setCaptchaReset] = useState(0); const configured = isSupabaseConfigured();
  const expectedRole = roleLabel.toLowerCase().includes("siswa") ? "siswa" : roleLabel.toLowerCase().includes("wali") ? "wali_kelas" : roleLabel.toLowerCase().includes("kepala") ? "kepala_sekolah" : roleLabel.toLowerCase().includes("guru") ? "guru" : undefined;
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    if (username.trim().length < 3) { setState("error"); setError("Email/akun wajib diisi."); return; }
    if (password.length < 4) { setState("error"); setError("Email/password tidak sesuai."); return; }
    setState("submitting");
    if (configured) {
      if (turnstileEnabled() && !captchaToken) { setState("error"); setError("Selesaikan verifikasi keamanan (CAPTCHA) terlebih dahulu."); return; }
      const res = await signInWithPassword(username, password, captchaToken);
      if (res?.error) { setState("error"); setError(res.error); setCaptchaToken(null); setCaptchaReset((r) => r + 1); return; }
      const active = await fetchSession();
      if (!active?.user) { setState("error"); setError("Login berhasil, tetapi profil peran belum tersedia. Pastikan skema & profil Supabase sudah diterapkan."); return; }
      if (expectedRole && active.user.role !== expectedRole) { setState("error"); setError(`Akun ini bukan peran ${roleLabel}. Gunakan portal yang sesuai.`); return; }
      if (storageKey) { try { window.localStorage.setItem(storageKey, JSON.stringify({ ...(session ?? {}), ...active.user })); } catch {} }
      const userRole = active.user.role; setState("success"); setTimeout(() => router.push(landingForRole(userRole) || redirectTo), 700); return;
    }
    await new Promise((r) => setTimeout(r, 900));
    if (username.trim().toLowerCase() === "salah") { setState("error"); setError("Email atau password tidak sesuai."); return; }
    if (storageKey) { try { window.localStorage.setItem(storageKey, JSON.stringify(session ?? {})); } catch {} }
    setState("success"); setTimeout(() => router.push(redirectTo), 700);
  };
  return (
    <main className="grid min-h-screen w-full place-items-center bg-cream px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center"><span className="mx-auto grid h-14 w-14 place-items-center overflow-hidden rounded-2xl border bg-white p-1 shadow"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={56} height={56} className="h-full w-full object-contain" /></span><h1 className="mt-4 text-xl font-bold text-navy-deep">SMP Empat Lima 3 Kedungpring</h1><p className="mt-1 text-sm text-muted-foreground">Login {roleLabel}</p><p className={`mt-2 inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1 text-xs font-semibold ${accent ?? "text-royal"}`}><RoleIcon className="h-3.5 w-3.5" aria-hidden /> Peran: {roleLabel}</p></div>
        <div className="rounded-2xl border bg-white p-7 shadow-sm">
          {configured ? (
            null
          ) : (
            <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><strong>Simulasi Fase 1.</strong> Belum terhubung backend; jangan masukkan kredensial sungguhan.</div>
          )}
          {state === "success" ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden /><p className="mt-2 font-bold text-emerald-900">{configured ? "Login berhasil" : "Login berhasil (simulasi)"}</p><p className="mt-1 text-sm text-emerald-800">Mengarahkan…</p></div> : (
            <form onSubmit={onSubmit} noValidate className="grid gap-4">
              <label className="grid gap-1.5 text-sm"><span className="font-medium text-navy-deep">{configured ? "Email" : "Akun / Username"}</span><span className="relative"><User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" className="w-full rounded-lg border px-9 py-2.5 outline-none focus:border-royal" aria-invalid={state === "error"} /></span></label>
              <label className="grid gap-1.5 text-sm"><span className="font-medium text-navy-deep">Password</span><span className="relative"><Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-lg border px-9 py-2.5 pr-10 outline-none focus:border-royal" aria-invalid={state === "error"} /><button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-navy-deep">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              {configured && <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />}
              <button type="submit" disabled={state === "submitting"} className="inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-bold text-white hover:bg-royal/90 disabled:opacity-60">{state === "submitting" ? <><Loader2 className="h-4 w-4 animate-spin" /> Memproses…</> : <>Masuk</>}</button>
              <div className="flex items-center justify-between text-xs"><Link href={helpHref ?? "/login"} className="text-royal hover:underline">Lupa password?</Link><span className="inline-flex items-center gap-1 text-muted-foreground"><HelpCircle className="h-3.5 w-3.5" /> Bantuan admin</span></div>
            </form>)}
        </div>
        <p className="mt-5 text-center text-sm text-muted-foreground"><Link href="/login" className="text-royal hover:underline">Login melalui portal sekolah</Link> · <Link href="/" className="inline-flex items-center gap-1 hover:text-navy-deep"><ArrowLeft className="h-4 w-4" /> Kembali ke website utama</Link></p>
      </div>
    </main>);
}
