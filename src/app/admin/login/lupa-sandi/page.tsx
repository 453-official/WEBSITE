"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { TurnstileWidget, turnstileEnabled } from "@/components/school/turnstile-widget";

export default function Page() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (turnstileEnabled() && !captchaToken) { setError("Selesaikan verifikasi keamanan (CAPTCHA) terlebih dahulu."); return; }
    setBusy(true);
    try {
      const sb = createClient();
      if (!sb || !isSupabaseConfigured()) throw new Error("Layanan email reset belum dikonfigurasi. Hubungi pihak sekolah untuk bantuan masuk akun.");
      const { error: err } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/reset-password`,
        captchaToken: captchaToken ?? undefined,
      });
      if (err) throw new Error(err.message);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim tautan reset.");
      setCaptchaToken(null); setCaptchaReset((r) => r + 1);
    } finally { setBusy(false); }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-navy-deep px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-7">
        <h1 className="text-xl font-bold text-navy-deep">Lupa kata sandi admin</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Masukkan email admin terdaftar. Bila email terdaftar, tautan untuk mengatur kata sandi baru akan dikirim ke kotak masuk Anda.</p>
        {sent ? (
          <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" aria-hidden />
            <p className="mt-2 font-semibold text-emerald-900">Permintaan dikirim</p>
            <p className="mt-1 text-xs text-emerald-800">Periksa kotak masuk (termasuk folder spam) pada email <strong>{email}</strong>, lalu buka tautan resetnya.</p>
          </div>
        ) : (
          <form className="mt-5 grid gap-3" onSubmit={submit}>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <label className="grid gap-1.5 text-sm"><span className="font-medium">Email admin</span>
              <span className="relative"><Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border py-2.5 pl-9 pr-3" placeholder="nama@example.com" autoComplete="email" /></span>
            </label>
            <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-bold text-white hover:bg-royal/90 disabled:opacity-60">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Mengirim…</> : "Kirim tautan reset"}
            </button>
          </form>
        )}
        <p className="mt-4"><Link href="/admin/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden /> Kembali</Link></p>
      </div>
    </main>
  );
}
