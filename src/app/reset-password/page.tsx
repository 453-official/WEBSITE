"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, GraduationCap, KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Session } from "@supabase/supabase-js";

/**
 * Halaman tujuan tautan reset kata sandi (Supabase PASSWORD_RECOVERY).
 * Sesi pemulihan hanya berlaku sesaat setelah tautan dari email dibuka.
 */
export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) { queueMicrotask(() => setChecked(true)); return; }
    const sb = createClient();
    if (!sb) { queueMicrotask(() => setChecked(true)); return; }
    let cancelled = false;
    void sb.auth.getSession().then(({ data }) => { if (!cancelled) { setSession(data.session); setChecked(true); } });
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => { setSession(s); setChecked(true); });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError("Kata sandi baru minimal 8 karakter."); return; }
    if (password !== confirm) { setError("Konfirmasi kata sandi tidak sama."); return; }
    setBusy(true); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.auth.updateUser({ password });
      if (err) throw new Error(err.message);
      setDone(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memperbarui kata sandi."); }
    finally { setBusy(false); }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-2xl border bg-white p-7 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-royal text-white"><GraduationCap className="h-5 w-5" aria-hidden /></span>
          <p className="font-bold text-navy-deep">Portal Akun Terpadu</p>
        </div>
        <h1 className="text-xl font-bold text-navy-deep">Atur Kata Sandi Baru</h1>
        {!checked ? <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memeriksa tautan reset…</p>
          : done ? (
            <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" aria-hidden />
              <p className="mt-2 font-semibold text-emerald-900">Kata sandi berhasil diperbarui</p>
              <p className="mt-1 text-xs text-emerald-800">Silakan masuk kembali dengan kata sandi baru Anda.</p>
              <p className="mt-4"><Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline"><KeyRound className="h-4 w-4" aria-hidden /> Ke halaman masuk</Link></p>
            </div>
          ) : !session ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Tautan reset tidak berlaku atau sudah kedaluwarsa. Silakan minta tautan baru dari halaman <Link href="/login/lupa-password" className="font-semibold text-royal underline">Lupa kata sandi</Link>.
            </div>
          ) : (
            <form className="mt-5 grid gap-3" onSubmit={submit}>
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <label className="grid gap-1.5 text-sm"><span className="font-medium">Kata sandi baru (min. 8 karakter)</span>
                <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border py-2.5 px-3" autoComplete="new-password" />
              </label>
              <label className="grid gap-1.5 text-sm"><span className="font-medium">Ulangi kata sandi baru</span>
                <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="rounded-lg border py-2.5 px-3" autoComplete="new-password" />
              </label>
              <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-bold text-white hover:bg-royal/90 disabled:opacity-60">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Menyimpan…</> : <><KeyRound className="h-4 w-4" aria-hidden /> Simpan kata sandi baru</>}
              </button>
            </form>
          )}
      </div>
    </main>
  );
}
