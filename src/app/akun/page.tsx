"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Camera, CheckCircle2, Clock3, Layers, Loader2, Lock, LogOut, MailWarning, Settings, ShieldAlert, Trash2 } from "lucide-react";
import { USER_ROLES } from "@/types/roles";
import { Container, PageHero } from "@/components/school/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signOut } from "@/lib/supabase/sign-in";
import { signOutGlobal } from "@/lib/supabase/sign-in";
import { MfaSettingsCard } from "@/components/admin/mfa-settings";
import { SessionGuard } from "@/components/layout/session-guard";
import { DEFAULT_REGISTRATION_MESSAGES, fetchRegistrationMessages } from "@/lib/registration-messages";
import { uploadMediaFile } from "@/lib/supabase/upload-media";

interface MeData {
  user: {
    email?: string; emailConfirmed?: boolean; name?: string; role?: string; active?: boolean;
    verificationStatus?: string; approvalNote?: string; whatsapp?: string; teachingSubjects?: string; identityMasked?: string; registeredGroup?: string; avatarUrl?: string | null;
  } | null;
  isSuperAdmin?: boolean;
  categories?: { code: string; label: string; dashboard_path: string; legacy_role?: string; isPrimary?: boolean }[];
}

const STATUS_LABEL: Record<string, string> = {
  menunggu_verifikasi_email: "Menunggu verifikasi email",
  menunggu_persetujuan: "Menunggu persetujuan administrator",
  disetujui: "Disetujui",
  ditolak: "Ditolak (akses publik sebagai Viewer)",
  perbaikan_diminta: "Perbaikan data diminta administrator",
  ditangguhkan: "Ditangguhkan administrator",
};

export default function Page() {
  const router = useRouter();
  const [data, setData] = useState<MeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [subjects, setSubjects] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState(DEFAULT_REGISTRATION_MESSAGES.pending);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/category/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: MeData) => {
        if (cancelled) return;
        if (!d?.user) { router.replace("/login?next=/akun"); return; }
        setData(d);
        setWhatsapp(d.user.whatsapp ?? "");
        setEmail(d.user.email ?? "");
        setAvatarUrl(d.user.avatarUrl ?? null);
        setSubjects(d.user.teachingSubjects ?? "");
      })
      .catch(() => { if (!cancelled) router.replace("/login?next=/akun"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    void fetchRegistrationMessages().then((m) => { if (!cancelled) setPendingMessage(m.pending); }).catch(() => {});
    return () => { cancelled = true; };
  }, [router]);

  const logout = async () => { await signOut(); window.location.assign("/"); };
  const logoutAllDevices = async () => {
    if (!window.confirm("Keluar dari semua perangkat? Semua sesi akun Super Administrator akan diakhiri dan Anda harus login ulang di mana pun.")) return;
    try { await signOutGlobal(); } catch { /* tetap lanjut ke login */ }
    window.location.assign("/login");
  };

  const isSuperAdmin = Boolean(data?.isSuperAdmin || data?.user?.role === "administrator" || data?.categories?.some((c) => c.legacy_role === "administrator"));

  const changeAvatar = async (file: File | undefined, clear = false) => {
    if (isSuperAdmin) return;
    setAvatarBusy(true); setAvatarError(null); setSavedMsg(null);
    try {
      let nextUrl: string | null = null;
      if (!clear) {
        if (!file) return;
        if (!file.type.startsWith("image/")) throw new Error("Berkas foto harus berupa gambar (JPG/PNG/WebP).");
        const up = await uploadMediaFile(file, "avatars");
        if (up.simulated) throw new Error("Penyimpanan foto belum tersedia (Supabase belum dikonfigurasi).");
        nextUrl = up.url;
      }
      const res = await fetch("/api/akun/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avatarUrl: nextUrl }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.error || "Gagal menyimpan foto profil.");
      setAvatarUrl(nextUrl);
      setSavedMsg(clear ? "Foto profil dihapus." : "Foto profil diperbarui.");
    } catch (e) {
      setAvatarError(e instanceof Error ? e.message : "Gagal memperbarui foto profil.");
    } finally { setAvatarBusy(false); if (avatarFileRef.current) avatarFileRef.current.value = ""; }
  };

  const showSubjects = Boolean(
    data?.user?.role === "guru" ||
    data?.user?.registeredGroup === "guru" ||
    data?.categories?.some((c) => c.legacy_role === "guru")
  );

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null); setSavedMsg(null);
    const wantsPassword = newPassword.trim() !== "";
    if (wantsPassword && newPassword.length < 8) { setSaveError("Kata sandi baru minimal 8 karakter."); return; }
    if (wantsPassword && isSuperAdmin && !(newPassword.length >= 12 && /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) && /\d/.test(newPassword))) { setSaveError("Kata sandi Super Administrator minimal 12 karakter dengan huruf besar, huruf kecil, dan angka."); return; }
    if (wantsPassword && newPassword !== confirmPassword) { setSaveError("Konfirmasi kata sandi baru tidak sama."); return; }
    setSaving(true);
    try {
      const emailChanged = email.trim().toLowerCase() !== (data?.user?.email ?? "").toLowerCase() && email.trim() !== "";
      if (emailChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setSaveError("Alamat email baru tidak valid."); setSaving(false); return; }
      const res = await fetch("/api/akun/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp, ...(showSubjects ? { subjects } : {}), ...(wantsPassword ? { password: newPassword } : {}), ...(emailChanged ? { email: email.trim().toLowerCase() } : {}) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setSaveError(d?.error || "Gagal menyimpan pengaturan."); return; }
      setNewPassword(""); setConfirmPassword("");
      const parts: string[] = [wantsPassword ? "Pengaturan tersimpan. Kata sandi baru berlaku pada login berikutnya." : "Pengaturan tersimpan."];
      if (emailChanged) parts.push(d?.emailPending ? "Tautan konfirmasi perubahan email telah dikirim — buka email baru Anda untuk menyelesaikannya; setelah itu gunakan email baru untuk masuk." : "Email login berhasil diperbarui.");
      setSavedMsg(parts.join(" "));
    } catch { setSaveError("Gagal menyimpan pengaturan. Periksa koneksi lalu coba lagi."); }
    finally { setSaving(false); }
  };

  return (
    <>
      <SessionGuard loginPath="/login" />
      <PageHero kicker="Akun Saya" title="Status Akun" description="Profil, status verifikasi, dan kategori akses yang telah ditetapkan administrator." crumbs={[{ label: "Akun" }]} />
      <Container className="max-w-3xl py-12">
        {loading ? <Card className="border bg-card p-6 text-sm text-muted-foreground">Memuat status akun…</Card>
          : !data?.user ? <Card className="border bg-card p-6 text-sm text-muted-foreground">Mengarahkan ke halaman login…</Card>
          : (
            <div className="grid gap-5">
              <Card className="border bg-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-navy-deep">{data.user.name || "Pengguna"}</h2>
                    {data.user.identityMasked && <p className="mt-1 text-xs text-muted-foreground">Identitas terverifikasi: {data.user.identityMasked}</p>}
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${isSuperAdmin || data.user.verificationStatus === "disetujui" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                    {isSuperAdmin || data.user.verificationStatus === "disetujui" ? <BadgeCheck className="h-4 w-4" aria-hidden /> : <Clock3 className="h-4 w-4" aria-hidden />}
                    {isSuperAdmin ? "Disetujui · Akses Penuh" : (STATUS_LABEL[data.user.verificationStatus ?? ""] ?? "Menunggu persetujuan administrator")}
                  </span>
                </div>
                {!isSuperAdmin && !data.user.emailConfirmed && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    <MailWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    Email Anda belum terverifikasi. Klik tautan verifikasi yang dikirim ke kotak masuk, lalu masuk lagi.
                  </p>
                )}
                {!isSuperAdmin && (data.user.verificationStatus === "menunggu_verifikasi_email" || data.user.verificationStatus === "menunggu_persetujuan") && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>{pendingMessage}</span>
                  </p>
                )}
                {data.user.approvalNote && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-cream p-3 text-sm text-navy-deep">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden />
                    <span><strong>Catatan administrator:</strong> {data.user.approvalNote}</span>
                  </p>
                )}
                <p className="mt-4 text-sm text-muted-foreground">
                  Peran profil: <strong className="text-navy-deep">{USER_ROLES.find((r) => r.id === data?.user?.role)?.label ?? data?.user?.role ?? "Viewer"}</strong>
                  {!isSuperAdmin && data.user.verificationStatus !== "disetujui" && " — Anda dapat membuka halaman publik dan halaman status ini. Dashboard khusus akan terbuka setelah disetujui administrator."}
                  {isSuperAdmin && " — Super Administrator memiliki akses penuh ke seluruh sistem."}
                </p>
              </Card>

              <Card id="pengaturan" className="scroll-mt-24 border bg-card p-6">
                <h3 className="flex items-center gap-2 font-bold text-navy-deep"><Settings className="h-5 w-5 text-royal" aria-hidden /> Pengaturan Akun</h3>
                <p className="mt-1 text-sm text-muted-foreground">Nama asli dan ID pengguna berasal dari database induk sekolah — tetap terlihat di sini, tetapi terkunci dan tidak dapat diubah. Nomor WhatsApp, email, kata sandi, dan bidang (guru) dapat diubah kapan saja dan berlaku setelah disimpan.</p>
                <form onSubmit={saveSettings} className="mt-4 grid gap-4">
                  <div className="grid gap-1.5">
                    <span className="text-sm font-medium">Foto Profil</span>
                    <div className="flex flex-wrap items-center gap-3">
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarUrl} alt="Foto profil Anda" className="h-16 w-16 rounded-full object-cover ring-2 ring-royal/25" />
                      ) : (
                        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-royal/10 text-lg font-bold text-royal" aria-hidden>{(data.user.name ?? "A").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "A"}</span>
                      )}
                      <div className="min-w-0">
                        {isSuperAdmin ? (
                          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> Foto profil Super Administrator dikunci oleh sistem dan tidak dapat diganti dari halaman ini.</p>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <input ref={avatarFileRef} type="file" accept="image/*" className="hidden" aria-label="Pilih foto profil" onChange={(e) => { void changeAvatar(e.target.files?.[0]); }} />
                              <Button type="button" variant="outline" size="sm" disabled={avatarBusy} onClick={() => avatarFileRef.current?.click()}>
                                {avatarBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Camera className="mr-1 h-4 w-4 text-royal" aria-hidden />}
                                {avatarBusy ? "Mengunggah…" : avatarUrl ? "Ganti Foto" : "Tambah Foto"}
                              </Button>
                              {avatarUrl && (
                                <Button type="button" variant="ghost" size="sm" disabled={avatarBusy} onClick={() => void changeAvatar(undefined, true)} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                                  <Trash2 className="mr-1 h-4 w-4" aria-hidden /> Hapus
                                </Button>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">JPG/PNG/WebP. Foto besar dikompresi otomatis.</p>
                          </>
                        )}
                      </div>
                    </div>
                    {avatarError && <p role="alert" className="text-xs text-red-600">{avatarError}</p>}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="accName">Nama Asli</Label>
                      <Input id="accName" value={data?.user?.name ?? "—"} readOnly disabled className="bg-cream text-navy-deep" aria-readonly="true" />
                      <p className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3 shrink-0" aria-hidden /> Terkunci dari database induk sekolah.</p>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="accIdentity">ID Pengguna</Label>
                      <Input id="accIdentity" value={data?.user?.identityMasked ?? data?.user?.email ?? "—"} readOnly disabled className="bg-cream font-mono text-navy-deep" aria-readonly="true" />
                      <p className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3 shrink-0" aria-hidden /> {data?.user?.identityMasked ? "NUPTK/NISN terdaftar (tersamar demi privasi). Terkunci." : "Identitas login akun ini. Terkunci."}</p>
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="accEmail">Email</Label>
                    <Input id="accEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoComplete="email" />
                    <p className="text-xs text-muted-foreground">Mengubah email memerlukan konfirmasi melalui tautan yang dikirim ke email baru (bila diminta sistem).</p>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="accWa">Nomor WhatsApp</Label>
                    <Input id="accWa" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08xxxxxxxxxx" autoComplete="tel" />
                  </div>
                  {showSubjects && (
                    <div className="grid gap-1.5">
                      <Label htmlFor="accSubjects">Mapel / Bidang yang Diampu</Label>
                      <Input id="accSubjects" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Mis. Matematika, Bahasa Indonesia" maxLength={200} />
                      <p className="text-xs text-muted-foreground">Isi sendiri mata pelajaran atau bidang yang Anda ampu; pisahkan dengan koma bila lebih dari satu.</p>
                    </div>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="accNewPw">Kata Sandi Baru</Label>
                      <Input id="accNewPw" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Kosongkan bila tidak diganti" autoComplete="new-password" />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="accConfirmPw">Konfirmasi Kata Sandi Baru</Label>
                      <Input id="accConfirmPw" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Ulangi kata sandi baru" autoComplete="new-password" />
                    </div>
                  </div>
                  {saveError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{saveError}</p>}
                  {savedMsg && <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />{savedMsg}</p>}
                  <div><Button type="submit" disabled={saving}>{saving ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Menyimpan…</> : "Simpan Pengaturan"}</Button></div>
                </form>
              </Card>

              {isSuperAdmin && (
                <>
                  <MfaSettingsCard />
                  <Card className="border bg-card p-6">
                    <h3 className="flex items-center gap-2 font-bold text-navy-deep"><ShieldAlert className="h-5 w-5 text-royal" aria-hidden /> Keamanan Super Administrator</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Akun ini adalah akun dengan prioritas keamanan tertinggi: gunakan kata sandi kuat (minimal 12 karakter) dan aktifkan verifikasi dua langkah di atas. Bila perangkat Anda hilang, akhiri semua sesi berikut.</p>
                    <Button type="button" variant="outline" className="mt-3 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => void logoutAllDevices()}>
                      <LogOut className="mr-1 h-4 w-4" aria-hidden /> Keluar dari semua perangkat
                    </Button>
                  </Card>
                </>
              )}

              <Card className="border bg-card p-6">
                <h3 className="flex items-center gap-2 font-bold text-navy-deep"><Layers className="h-5 w-5 text-royal" aria-hidden /> Kategori Akses Anda</h3>
                {(data.categories ?? []).length === 0 ? (
                  isSuperAdmin ? (
                    <p className="mt-2 text-sm text-muted-foreground">Super Administrator memiliki <strong className="text-navy-deep">akses penuh ke seluruh sistem</strong> tanpa perlu penetapan kategori. Kategori hanya mengatur jalan masuk dashboard khusus di bawah ini.</p>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Belum ada kategori yang ditetapkan administrator. Akun Anda saat ini berstatus Viewer.</p>
                  )
                ) : (
                  <ul className="mt-3 grid gap-2">
                    {(data.categories ?? []).map((c) => (
                      <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-cream px-4 py-3">
                        <span className="font-semibold text-navy-deep">{c.label}{c.isPrimary ? " (utama)" : ""}</span>
                        <Button asChild size="sm" variant="outline"><a href={c.dashboard_path}>Buka Dashboard</a></Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild><Link href="/">Kembali ke Website Utama</Link></Button>
                <Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" aria-hidden /> Keluar</Button>
              </div>
            </div>
          )}
      </Container>
    </>
  );
}
