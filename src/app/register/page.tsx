"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, GraduationCap, Loader2, Lock, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Container, PageHero } from "@/components/school/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { fetchSession } from "@/lib/supabase/sign-in";
import { DEFAULT_REGISTRATION_MESSAGES, fetchRegistrationMessages, type RegistrationMessages } from "@/lib/registration-messages";

type Group = "guru" | "siswa" | "alumni";
type Step = 1 | 2 | 3 | "done";

const GROUPS: { id: Group; label: string; desc: string; icon: typeof GraduationCap; idLabel: string }[] = [
  { id: "guru", label: "Dewan Guru / Tenaga Kependidikan", desc: "Guru dan tenaga kependidikan dengan NUPTK.", icon: Building2, idLabel: "NUPTK" },
  { id: "siswa", label: "Peserta Didik Aktif", desc: "Siswa yang masih aktif di sekolah.", icon: UserRound, idLabel: "NISN" },
  { id: "alumni", label: "Alumni", desc: "Lulusan sekolah yang tercatat sebagai alumni.", icon: GraduationCap, idLabel: "NISN" },
];

export default function Page() {
  const [step, setStep] = useState<Step>(1);
  const [group, setGroup] = useState<Group>("guru");
  const [name, setName] = useState("");
  const [identity, setIdentity] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<{ token: string; fullName: string; masked: string } | null>(null);
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Hanya status "sedang login via Google" yang disimpan — alamat email sesi
  // tidak pernah ditampilkan di halaman publik mana pun.
  const [hasGoogleSession, setHasGoogleSession] = useState(false);
  const [messages, setMessages] = useState<RegistrationMessages>(DEFAULT_REGISTRATION_MESSAGES);

  useEffect(() => {
    void fetchSession().then((s) => {
      if (s?.user?.email) setHasGoogleSession(true);
    }).catch(() => {});
    void fetchRegistrationMessages().then(setMessages).catch(() => {});
  }, []);

  const selected = GROUPS.find((g) => g.id === group)!;

  const checkIdentity = async () => {
    setError(null);
    setChecking(true);
    try {
      const res = await fetch("/api/register/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group, name, identity }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        setError(data?.error || "Identitas tidak ditemukan atau tidak sesuai dengan database sekolah. Silakan periksa kembali data Anda atau hubungi pihak sekolah.");
        return;
      }
      setVerified({ token: data.token, fullName: data.fullName, masked: data.masked });
      setStep(3);
    } catch {
      setError("Identitas tidak ditemukan atau tidak sesuai dengan database sekolah. Silakan periksa kembali data Anda atau hubungi pihak sekolah.");
    } finally { setChecking(false); }
  };

  const submitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!verified) return;
    if (!hasGoogleSession && password.length < 8) return setError("Kata sandi minimal 8 karakter.");
    if (!hasGoogleSession && password !== confirm) return setError("Konfirmasi kata sandi tidak sama.");
    setSubmitting(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: verified.token, email, whatsapp, password: hasGoogleSession ? undefined : password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data?.error || "Gagal membuat akun."); return; }
      setStep("done");
    } catch { setError("Gagal membuat akun. Coba lagi beberapa saat."); }
    finally { setSubmitting(false); }
  };

  const googleLogin = async () => {
    const sb = createClient();
    if (!sb) { setError("Google Login belum dikonfigurasi."); return; }
    await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/register` } });
  };

  return (
    <>
      <PageHero kicker="Registrasi Akun" title="Daftar Akun Sekolah" description={messages.intro} crumbs={[{ label: "Registrasi" }]} />
      <Container className="max-w-3xl py-12">
        {step === "done" ? (
          <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
            <h2 className="mt-3 text-xl font-bold text-emerald-900">Akun berhasil dibuat</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-emerald-800">
              {hasGoogleSession ? messages.successGoogle : messages.successEmail}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button asChild><Link href="/login">Login Sekarang</Link></Button>
              <Button asChild variant="outline"><Link href="/">Kembali ke Beranda</Link></Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6">
            <ol className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" aria-label="Langkah registrasi">
              {(["1 Pilih Kategori", "2 Verifikasi Identitas", "3 Buat Akun"] as const).map((label, i) => {
                const n = (i + 1) as Step;
                const active = step === n;
                return (
                  <li key={label} className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${active ? "bg-royal text-white" : "bg-muted text-muted-foreground"}`}>
                    <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${active ? "bg-white text-royal" : "bg-white text-muted-foreground"}`}>{i + 1}</span>
                    <span className="hidden sm:inline">{label.split(" ").slice(1).join(" ")}</span>
                  </li>
                );
              })}
            </ol>

            {step === 1 && (
              <section className="grid gap-3" aria-label="Pilih kategori registrasi">
                {GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => { setGroup(g.id); setError(null); }}
                    aria-pressed={group === g.id}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5 ${group === g.id ? "border-royal bg-royal/5 shadow-md shadow-royal/10 ring-1 ring-royal/30" : "bg-card hover:border-royal/40"}`}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-royal/10 text-royal"><g.icon className="h-5 w-5" aria-hidden /></span>
                    <span>
                      <span className="block font-bold text-navy-deep">{g.label}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{g.desc}</span>
                    </span>
                  </button>
                ))}
                <Button size="lg" onClick={() => setStep(2)} className="mt-2 w-full sm:w-auto">Lanjut: Verifikasi Identitas</Button>
              </section>
            )}

            {step === 2 && (
              <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6" aria-label={`Verifikasi identitas ${selected.label}`}>
                <h2 className="font-bold text-navy-deep">Verifikasi Identitas — {selected.label}</h2>
                <p className="text-sm text-muted-foreground">Yang menjadi patokan adalah <strong className="text-navy-deep">{selected.idLabel}</strong> yang sudah terdaftar di database sekolah — nama cukup diisi untuk formulir, nama resmi akun diambil dari data sekolah. Kami tidak menampilkan apakah {selected.idLabel} seseorang terdaftar.</p>
                <div className="grid gap-1.5">
                  <Label htmlFor="regName">Nama Lengkap *</Label>
                  <Input id="regName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" autoComplete="name" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="regIdentity">{selected.idLabel} *</Label>
                  <Input id="regIdentity" value={identity} onChange={(e) => setIdentity(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" placeholder={selected.idLabel} />
                </div>
                {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => { setStep(1); setError(null); }}>Kembali</Button>
                  <Button type="button" onClick={checkIdentity} disabled={checking || name.trim().length < 3 || identity.trim().length < 6}>
                    {checking ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memeriksa…</> : <><ShieldCheck className="h-4 w-4" aria-hidden /> Periksa Identitas</>}
                  </Button>
                </div>
              </section>
            )}

            {step === 3 && verified && (
              <form onSubmit={submitAccount} className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6" aria-label="Formulir pembuatan akun">
                <h2 className="font-bold text-navy-deep">Buat Akun Anda</h2>
                <div className="grid gap-3 rounded-xl bg-cream p-4 text-sm">
                  <p><span className="font-semibold text-navy-deep">Nama lengkap:</span> {verified.fullName} <span className="text-muted-foreground">(dari database sekolah, tidak dapat diubah)</span></p>
                  <p><span className="font-semibold text-navy-deep">Kategori:</span> {selected.label}</p>
                  <p><span className="font-semibold text-navy-deep">{selected.idLabel}:</span> {verified.masked} <span className="text-muted-foreground">(tersamar)</span></p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="regEmail">Email Aktif *</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input id="regEmail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" placeholder="nama@email.com" autoComplete="email" />
                  </div>
                  <p className="text-xs text-muted-foreground">{hasGoogleSession ? "Isi dengan alamat email yang sama dengan akun Google yang baru digunakan, agar akun terhubung otomatis." : "Tautan verifikasi email akan dikirim ke alamat ini."}</p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="regWa">Nomor WhatsApp (opsional)</Label>
                  <Input id="regWa" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08xxxxxxxxxx" autoComplete="tel" />
                </div>
                {!hasGoogleSession && (<>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="regPass">Kata Sandi *</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <Input id="regPass" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" autoComplete="new-password" />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="regConfirm">Konfirmasi Kata Sandi *</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <Input id="regConfirm" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="pl-9" autoComplete="new-password" />
                      </div>
                    </div>
                  </div>
                </>)}
                {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => { setStep(2); setError(null); }}>Kembali</Button>
                  <Button type="submit" disabled={submitting}>{submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Membuat akun…</> : "Buat Akun"}</Button>
                </div>
                <p className="text-xs text-muted-foreground">Setelah akun dibuat, status awal Anda adalah <strong>Viewer</strong> sampai sekolah menyetujui dan menetapkan kategori akses Anda.</p>
              </form>
            )}

            <div className="rounded-2xl border bg-card p-4">
              <Button type="button" variant="outline" className="w-full" onClick={googleLogin}>
                <span className="mr-2 grid h-5 w-5 place-items-center rounded-full bg-white font-black text-royal ring-1 ring-slate-200" aria-hidden>G</span>
                Daftar / Login dengan Google
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">Login Google tetap wajib melewati verifikasi identitas database sekolah pada langkah 2.</p>
            </div>

            <p className="text-center text-sm text-muted-foreground">
              Sudah memiliki akun? <a className="font-semibold text-royal underline" href="/login">Login di sini</a>
            </p>
          </div>
        )}
      </Container>
    </>
  );
}
