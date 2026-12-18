"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Bell, BellRing, Check, Home, LayoutDashboard, Loader2, LogOut, Moon, Settings, Sun, UserRound } from "lucide-react";
import { getExistingSubscription, pushSupported, subscribeToPush, unsubscribeFromPush } from "@/lib/push-client";
import { clearSession } from "@/hooks/use-auto-logout";
import { landingForRole, signOut } from "@/lib/supabase/sign-in";
import { USER_ROLES } from "@/types/roles";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useThemeDark } from "@/components/layout/theme-toggle";

interface MeData {
  user: { name?: string; role?: string; avatarUrl?: string | null } | null;
  isSuperAdmin?: boolean;
  categories?: { code: string; label: string; dashboard_path?: string; isPrimary?: boolean }[];
  activeCategory?: { code: string; label: string; dashboard_path?: string } | null;
}

const roleLabel = (role?: string) => USER_ROLES.find((r) => r.id === role)?.label ?? "Akun Sekolah";

const initialsOf = (name?: string, role?: string) => {
  const src = (name ?? "").trim();
  if (src) return src.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "A";
  return roleLabel(role).slice(0, 1).toUpperCase();
};

/**
 * Menu akun untuk pengguna yang sudah login: Profil Akun, Pengaturan Akun,
 * Dashboard Saya, dan Keluar. Dipakai di dashboard administrator, portal
 * guru/wali kelas/kepala sekolah/siswa, dan header situs publik.
 * Alamat email sesi tidak pernah ditampilkan.
 */
export function AccountMenu({ loginPath = "/login", fallback = null }: { loginPath?: string; fallback?: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState<MeData | "loading">("loading");
  const [switchTarget, setSwitchTarget] = useState<{ code: string; label: string; dashboard_path?: string } | null>(null);
  const [switchBusy, setSwitchBusy] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushSupportedState, setPushSupportedState] = useState<boolean | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [themeDark, toggleTheme] = useThemeDark();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/category/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: MeData) => { if (!cancelled) setMe(d?.user ? d : { user: null }); })
      .catch(() => { if (!cancelled) setMe({ user: null }); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Nilai browser dibaca setelah mount; setState dibungkus callback async
    // agar tidak memicu render berantai di dalam body effect.
    queueMicrotask(() => { if (!cancelled) setPushSupportedState(pushSupported()); });
    void getExistingSubscription().then((sub) => { if (!cancelled) setPushOn(Boolean(sub)); }).catch(() => { if (!cancelled) setPushOn(false); });
    return () => { cancelled = true; };
  }, []);

  const togglePush = async () => {
    setPushBusy(true); setPushError(null);
    try {
      if (pushOn) { await unsubscribeFromPush(); setPushOn(false); }
      else { await subscribeToPush(); setPushOn(true); }
    } catch (e) {
      setPushError(e instanceof Error ? e.message : "Gagal mengubah notifikasi perangkat.");
    } finally { setPushBusy(false); }
  };

  const logout = async () => {
    try { clearSession(); } catch {}
    await signOut();
    window.location.assign(loginPath);
  };

  const doSwitch = async () => {
    if (!switchTarget) return;
    setSwitchBusy(true); setSwitchError(null);
    try {
      const res = await fetch("/api/category/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: switchTarget.code }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.error || "gagal");
      window.location.assign(d?.category?.dashboard_path || switchTarget.dashboard_path || landingForRole(me !== "loading" ? me.user?.role : undefined));
    } catch {
      setSwitchError("Gagal berpindah kategori. Silakan coba lagi atau hubungi pihak sekolah.");
      setSwitchBusy(false);
    }
  };

  if (me === "loading") {
    if (fallback) return <>{fallback}</>;
    return (
      <span className="grid h-9 w-9 place-items-center rounded-full bg-royal/15 text-royal" aria-label="Memuat akun">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      </span>
    );
  }

  if (!me.user) {
    if (fallback) return <>{fallback}</>;
    // Area terproteksi tanpa data sesi: menu generik tetap menawarkan jalan ke profil & keluar.
  }

  const user = me.user ?? undefined;
  const landing = landingForRole(user?.role);
  const multiCategory = (me.categories?.length ?? 0) > 1;

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu akun"
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-royal text-xs font-bold text-white shadow-sm ring-2 ring-white/30 transition hover:bg-royal/90 focus:outline-none focus-visible:ring-cyan-soft"
      >
        {user?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
        ) : (
          initialsOf(user?.name, user?.role)
        )}
      </button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border bg-white shadow-xl">
            <div className="border-b bg-cream px-4 py-3">
              <p className="truncate text-sm font-bold text-navy-deep">{user?.name || "Akun Saya"}</p>
              <p className="text-xs text-muted-foreground">{roleLabel(user?.role)}</p>
              {multiCategory && me.activeCategory && (
                <p className="mt-0.5 text-xs text-muted-foreground">Kategori aktif: <strong className="text-navy-deep">{me.activeCategory.label}</strong></p>
              )}
            </div>
            {(me.categories?.length ?? 0) > 0 && (
              <div className="border-b px-1.5 py-2">
                <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Beralih sebagai</p>
                <div className="grid gap-0.5">
                  {(me.categories ?? []).slice().sort((a, b) => Number((a as { sort_order?: number }).sort_order ?? 0) - Number((b as { sort_order?: number }).sort_order ?? 0)).map((c) => {
                    const isActiveCat = me.activeCategory?.code === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        disabled={isActiveCat}
                        onClick={() => { setOpen(false); setSwitchTarget(c); setSwitchError(null); }}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm",
                          isActiveCat ? "cursor-default bg-royal/10 font-bold text-royal" : "font-medium text-navy-deep hover:bg-cream"
                        )}
                      >
                        <span>{c.label}</span>
                        {isActiveCat ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide"><Check className="h-3.5 w-3.5" aria-hidden /> Aktif</span>
                        ) : (
                          <ArrowLeftRight className="h-3.5 w-3.5 text-royal/60" aria-hidden />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <nav className="p-1.5 text-sm" aria-label="Menu akun">
              <Link href="/akun" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream">
                <UserRound className="h-4 w-4 text-royal" aria-hidden /> Profil Akun
              </Link>
              <Link href="/akun#pengaturan" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream">
                <Settings className="h-4 w-4 text-royal" aria-hidden /> Pengaturan Akun
              </Link>
              <button type="button" role="menuitemradio" aria-checked={themeDark} onClick={toggleTheme} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream">
                {themeDark ? <Sun className="h-4 w-4 text-royal" aria-hidden /> : <Moon className="h-4 w-4 text-royal" aria-hidden />}
                <span>Mode Gelap</span>
                <span aria-hidden className={cn("relative ml-auto h-5 w-9 shrink-0 rounded-full transition-colors", themeDark ? "bg-royal" : "bg-slate-300")}>
                  <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", themeDark ? "left-[18px]" : "left-0.5")} />
                </span>
              </button>
              {pushSupportedState === false ? (
                <span className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-muted-foreground" role="menuitem" aria-disabled="true">
                  <Bell className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="text-left leading-snug">Notifikasi Perangkat<br /><span className="text-xs font-normal">tidak didukung browser ini — gunakan Chrome terbaru / aplikasi terpasang</span></span>
                </span>
              ) : (
                <>
                <button type="button" role="menuitem" disabled={pushBusy || pushOn === null} onClick={() => void togglePush()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream disabled:opacity-60">
                  {pushOn ? <BellRing className="h-4 w-4 shrink-0 text-royal" aria-hidden /> : <Bell className="h-4 w-4 shrink-0 text-royal" aria-hidden />}
                  <span className="text-left">Notifikasi Perangkat{pushOn === null ? "…" : pushOn ? " (Aktif)" : " (Nonaktif)"}</span>
                </button>
                {pushError && <p role="alert" className="px-3 pb-1.5 text-xs leading-relaxed text-red-600">{pushError}</p>}
                </>
              )}
              {landing !== pathname && (
                <Link href={landing} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream">
                  <LayoutDashboard className="h-4 w-4 text-royal" aria-hidden /> Dashboard Saya
                </Link>
              )}
              <Link href="/" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-navy-deep hover:bg-cream">
                <Home className="h-4 w-4 text-royal" aria-hidden /> Website Utama
              </Link>
              <div className="my-1 h-px bg-slate-100" aria-hidden />
              <button type="button" role="menuitem" onClick={logout} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-semibold text-red-600 hover:bg-red-50")}>
                <LogOut className="h-4 w-4" aria-hidden /> Keluar
              </button>
            </nav>
          </div>
        </>
      )}

      <Dialog open={switchTarget !== null} onOpenChange={(o) => { if (!o) { setSwitchTarget(null); setSwitchError(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Perpindahan Kategori</DialogTitle>
            <DialogDescription>
              Saat ini Anda menggunakan akses sebagai <strong>{me.activeCategory?.label ?? roleLabel(user?.role)}</strong>.
              Anda akan berpindah menggunakan akses sebagai <strong>{switchTarget?.label}</strong>.
              Apakah Anda yakin ingin berpindah kategori?
            </DialogDescription>
          </DialogHeader>
          {switchError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{switchError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={switchBusy} onClick={() => { setSwitchTarget(null); setSwitchError(null); }}>Batal</Button>
            <Button type="button" disabled={switchBusy} onClick={doSwitch}>
              {switchBusy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memproses…</> : "Ya, Pindah Kategori"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
