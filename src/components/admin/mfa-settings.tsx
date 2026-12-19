"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, ShieldAlert, KeyRound, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface TotpFactor { id: string; friendly_name?: string | null; status?: string }

/**
 * Pengaturan Verifikasi Dua Langkah (2FA/TOTP) untuk Super Administrator.
 * Kode dari aplikasi authenticator (Google Authenticator/Authy/dll) wajib
 * dimasukkan setelah kata sandi bila faktor ini aktif (ditegakkan middleware).
 */
export function MfaSettingsCard() {
  const configured = isSupabaseConfigured();
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [loading, setLoading] = useState(configured);
  const [enrollData, setEnrollData] = useState<{ factorId: string; qrCode: string; secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const sb = createClient();
    if (!sb) { setLoading(false); return; }
    try {
      const { data } = await sb.auth.mfa.listFactors();
      setFactors(((data?.totp ?? []) as TotpFactor[]).filter((f) => f.status === "verified"));
    } catch { /* daftar faktor opsional */ }
    finally { setLoading(false); }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, []);

  const startEnroll = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { data, error: err } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Super Administrator SMP453" });
      if (err) throw new Error(err.message);
      if (!data?.id || !data.totp) throw new Error("Gagal menyiapkan pendaftaran 2FA.");
      setEnrollData({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyiapkan pendaftaran 2FA."); }
    finally { setBusy(false); }
  };

  const verifyEnroll = async () => {
    if (!enrollData) return;
    const clean = code.replace(/\D/g, "");
    if (clean.length !== 6) { setError("Masukkan kode 6 digit dari aplikasi authenticator."); return; }
    setBusy(true); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { data: challenge, error: chErr } = await sb.auth.mfa.challenge({ factorId: enrollData.factorId });
      if (chErr || !challenge) throw new Error(chErr?.message ?? "Gagal membuat tantangan kode.");
      const { error: vErr } = await sb.auth.mfa.verify({ factorId: enrollData.factorId, challengeId: challenge.id, code: clean });
      if (vErr) throw new Error(vErr.message);
      setEnrollData(null); setCode("");
      setMessage("Verifikasi dua langkah aktif. Login Super Administrator berikutnya wajib memasukkan kode authenticator setelah kata sandi.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Kode tidak cocok. Coba lagi."); }
    finally { setBusy(false); }
  };

  const disable = async (factorId: string) => {
    if (!window.confirm("Nonaktifkan verifikasi dua langkah untuk akun ini? Login Super Administrator tidak lagi meminta kode authenticator.")) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.auth.mfa.unenroll({ factorId });
      if (err) throw new Error(err.message);
      setMessage("Verifikasi dua langkah telah dinonaktifkan untuk sesi ini.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menonaktifkan 2FA."); }
    finally { setBusy(false); }
  };

  if (!configured) return null;
  const active = factors[0] ?? null;

  return (
    <Card className="mb-6 border bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-navy-deep">
        {active ? <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden /> : <ShieldAlert className="h-5 w-5 text-amber-500" aria-hidden />}
        Keamanan Lanjutan — Verifikasi Dua Langkah (2FA)
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Khusus Super Administrator: setelah kata sandi, wajib kode 6 digit dari aplikasi authenticator
        (Google Authenticator, Authy, Microsoft Authenticator, dsb.). Penegakan dilakukan di server —
        sesi yang belum lolos kode tidak dapat membuka dashboard admin mana pun.
      </p>
      {loading ? <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memeriksa status 2FA…</p>
        : active ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <span className="inline-flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-4 w-4" aria-hidden /> 2FA aktif{active.friendly_name ? ` (${active.friendly_name})` : ""}</span>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void disable(active.id)}><Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden /> Nonaktifkan 2FA</Button>
          </div>
        ) : enrollData ? (
          <div className="mt-3 grid gap-3">
            <p className="text-sm text-navy-deep">Pindai kode QR berikut dengan aplikasi authenticator Anda, lalu masukkan kode 6 digit yang muncul untuk mengaktifkan:</p>
            {/* QR dari Supabase (data URI SVG) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enrollData.qrCode} alt="Kode QR pendaftaran verifikasi dua langkah" className="h-44 w-44 rounded-xl border bg-white p-2" />
            <p className="max-w-xl break-all rounded-lg bg-cream px-3 py-2 font-mono text-xs text-navy-deep">Kunci rahasia: {enrollData.secret}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="Kode 6 digit" className="w-40 rounded-lg border px-3 py-2 text-center font-mono tracking-widest" aria-label="Kode verifikasi 6 digit" />
              <Button type="button" onClick={() => void verifyEnroll()} disabled={busy || code.length !== 6}>{busy ? "Memeriksa…" : "Verifikasi & Aktifkan"}</Button>
              <Button type="button" variant="outline" onClick={() => { setEnrollData(null); setCode(""); }} disabled={busy}>Batal</Button>
            </div>
          </div>
        ) : (
          <div className="mt-3">
            <Button type="button" onClick={() => void startEnroll()} disabled={busy}><KeyRound className="mr-1 h-4 w-4" aria-hidden /> {busy ? "Menyiapkan…" : "Aktifkan 2FA untuk akun saya"}</Button>
            <p className="mt-2 text-xs text-muted-foreground">Siapkan aplikasi authenticator di ponsel Anda sebelum memulai. Simpan kunci rahasia di tempat aman — kunci itu diperlukan bila ponsel berganti.</p>
          </div>
        )}
      {message && <p role="status" className="mt-3 text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </Card>
  );
}
