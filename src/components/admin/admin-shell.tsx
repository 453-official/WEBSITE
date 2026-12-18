"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LogOut, Menu, Search, Bell, ChevronLeft, Home, UserRound, PanelLeftClose, PanelLeftOpen, LayoutGrid } from "lucide-react";
import Image from "next/image";
import { ADMIN_NAV, SUPER_ADMIN_NAV_GROUPS, SUPER_ADMIN_QUICK_NAV } from "@/lib/admin-nav";
import { clearSession } from "@/hooks/use-auto-logout";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SessionGuard, BackToSite } from "@/components/layout/session-guard";
import { AccountMenu } from "@/components/layout/account-menu";
import { isAdminPengelolaPath } from "@/types/roles";
import { isMenuHidden, useHiddenAdminMenus } from "@/hooks/use-hidden-admin-menus";


interface AdminNotifItem { id: string; kind: string; title: string; detail: string; href: string | null; at: string }

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Lonceng notifikasi Super Administrator: aktivitas pengguna lain (bukan oleh super admin ini sendiri). */
function AdminNotifications() {
  const [items, setItems] = useState<AdminNotifItem[]>([]);
  const [open, setOpen] = useState(false);
  const [uid, setUid] = useState<string>("");
  const [unread, setUnread] = useState(0);
  const [forbidden, setForbidden] = useState(false);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (res.status === 403) { setForbidden(true); return; }
      if (!res.ok) return;
      const data = (await res.json()) as { events?: AdminNotifItem[] };
      const events = data.events ?? [];
      setItems(events);
      setUid((prev) => prev);
      try {
        const me = (await (await fetch("/api/auth/session", { cache: "no-store" })).json().catch(() => ({}))) as { user?: { id?: string } | null };
        const myId = me?.user?.id ?? "";
        if (myId) setUid(myId);
        const key = `smp453.admin.notifSeen.${myId || "anon"}`;
        const seen = Number(window.localStorage.getItem(key) ?? 0);
        setUnread(events.filter((e) => Date.parse(e.at) > seen).length);
      } catch { /* abaikan */ }
    } catch { /* notifikasi bersifat opsional */ }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    const t = setInterval(() => { void load(); }, 60000);
    return () => { active = false; clearInterval(t); };
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        if (!("serviceWorker" in navigator)) { setPushOn(false); return; }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setPushOn(Boolean(sub));
      } catch { setPushOn(false); }
    })();
  }, []);

  const togglePush = async () => {
    setPushBusy(true); setPushError(null);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Browser ini tidak mendukung notifikasi perangkat.");
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: existing.endpoint }) }).catch(() => {});
        await existing.unsubscribe();
        setPushOn(false);
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Izin notifikasi ditolak browser.");
      const keyRes = await fetch("/api/push/subscribe", { cache: "no-store" });
      const keyJson = (await keyRes.json().catch(() => ({}))) as { publicKey?: string | null; configured?: boolean };
      if (!keyJson.publicKey) throw new Error("Kunci notifikasi server belum dikonfigurasi.");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey) as BufferSource });
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error("Gagal menyimpan langganan notifikasi.");
      setPushOn(true);
    } catch (e) {
      setPushError(e instanceof Error ? e.message : "Gagal mengubah notifikasi perangkat.");
    } finally { setPushBusy(false); }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void load();
      try {
        const key = `smp453.admin.notifSeen.${uid || "anon"}`;
        window.localStorage.setItem(key, String(Date.now()));
        setUnread(0);
      } catch { /* abaikan */ }
    }
  };

  return (
    <div className="relative">
      <button type="button" onClick={toggle} aria-label="Notifikasi aktivitas pengguna" aria-expanded={open} className="relative grid h-10 w-10 place-items-center rounded-lg border bg-white text-navy-deep shadow-sm transition hover:bg-cream">
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow" aria-label={`${unread} notifikasi baru`}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <button type="button" aria-label="Tutup notifikasi" onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
          <div className="fixed inset-x-3 top-[4.25rem] z-40 overflow-hidden rounded-2xl border bg-white shadow-2xl shadow-navy-deep/25 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[22rem]" role="dialog" aria-label="Notifikasi aktivitas pengguna">
            <div className="border-b bg-cream/70 px-4 py-2.5">
              <p className="text-sm font-bold text-navy-deep">Aktivitas Pengguna Lain</p>
              <p className="text-[11px] text-muted-foreground">Pendaftar baru, impor data, dan perubahan oleh akun lain — bukan oleh Anda.</p>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {forbidden ? (
                <p className="px-4 py-5 text-sm text-muted-foreground">Pusat notifikasi ini khusus Super Administrator.</p>
              ) : items.length === 0 ? (
                <p className="px-4 py-5 text-sm text-muted-foreground">Tidak ada aktivitas terbaru dari pengguna lain.</p>
              ) : (
                <ul className="divide-y">
                  {items.map((item) => {
                    const inner = (
                      <span className="block px-4 py-2.5">
                        <span className="block text-[13px] font-semibold leading-snug text-navy-deep">{item.title}</span>
                        {item.detail && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.detail}</span>}
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">{new Date(item.at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</span>
                      </span>
                    );
                    return (
                      <li key={item.id}>
                        {item.href ? <Link href={item.href} onClick={() => setOpen(false)} className="block transition hover:bg-cream/70">{inner}</Link> : inner}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {!forbidden && (
              <div className="border-t bg-cream/70 px-4 py-2.5">
                <button type="button" onClick={() => void togglePush()} disabled={pushBusy || pushOn === null} className="w-full rounded-lg border border-royal/25 bg-white px-3 py-2 text-xs font-bold text-royal transition hover:bg-royal/5 disabled:opacity-60">
                  {pushBusy ? "Memproses…" : pushOn ? "Notifikasi perangkat: AKTIF (ketuk untuk mematikan)" : "Aktifkan notifikasi ke perangkat ini"}
                </button>
                {pushError && <p role="alert" className="mt-1.5 text-xs leading-relaxed text-red-600">{pushError}</p>}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Fail-closed: arena terbatas (Admin) sampai sesi server membuktikan Super Administrator.
  // Penentuan memakai kategori akses aktif juga (akun guru berkategori Admin tetap terbatas),
  // bukan hanya peran profil — dan tidak pernah memercayai localStorage lama.
  const [isRestricted, setIsRestricted] = useState(true);
  const [live, setLive] = useState(false);
  // Navigasi hybrid panel Admin aktif bila sesi server membuktikan Super
  // Administrator atau Admin Pengelola (fail-closed saat memuat/simulasi).
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [superAdminName, setSuperAdminName] = useState("");
  const [navCollapsed, setNavCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem("smp453.superAdminNavCollapsed") === "1";
    } catch { return false; }
  });

  const toggleNavCollapsed = useCallback(() => {
    setNavCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("smp453.superAdminNavCollapsed", next ? "1" : "0"); } catch { /* abaikan */ }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d?.user) return;
        const restricted = d.user.isRestrictedAdmin === true || (d.user.isRestrictedAdmin === undefined && d.user.role === "admin_pengelola");
        setIsRestricted(restricted && d.user.isSuperAdmin !== true);
        setIsSuperAdmin(d.user.isSuperAdmin === true);
        if (typeof d.user.name === "string" && d.user.name.trim()) setSuperAdminName(d.user.name.trim());
        setLive(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const hiddenMenus = useHiddenAdminMenus();
  // Menu yang disembunyikan Super Administrator tidak tampil, tetapi halamannya
  // tetap tersimpan dan hanya bisa dibuka peran berhak lewat URL langsung.
  // Menu pengelola juga disaring dengan whitelist yang sama seperti middleware,
  // agar tidak ada item menu yang berujung redirect saat diklik.
  const navItems = ADMIN_NAV
    .filter((n) => !isMenuHidden(n.href, hiddenMenus))
    .filter((n) => (isRestricted ? isAdminPengelolaPath(n.href) : true));

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname?.startsWith(href));

  // Halaman login admin & tantangan 2FA berdiri sendiri (tanpa shell dashboard)
  if (pathname?.startsWith("/admin/login") || pathname?.startsWith("/admin/mfa-challenge")) return <>{children}</>;

  const NavList = (
    <nav aria-label="Menu dashboard" className="flex flex-col gap-0.5 px-2">
      {navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          aria-current={isActive(item.href) ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200 active:scale-[0.98]",
            isActive(item.href) ? "bg-gradient-to-r from-royal to-cyan-soft/70 font-semibold text-white shadow-lg shadow-royal/40" : "text-slate-300 hover:bg-white/5 hover:text-white"
          )}
        >
          <item.icon className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{item.label}</span>
        </Link>
      ))}
    </nav>
  );

  // ── Navigasi hybrid panel Admin: hanya bila sesi server mengonfirmasi
  // Super Administrator atau Admin Pengelola (live). Selama memuat / mode
  // simulasi / role lain tetap memakai JSX lama di bawah. Menu Admin tetap
  // disaring whitelist konten (isRestricted) seperti sebelumnya.
  const hybridRoleLabel = isSuperAdmin ? "Super Administrator" : "Admin";
  const isHybridAdmin = live && (isSuperAdmin || isRestricted);
  const renderGroupedNav = (iconOnly: boolean) => (
    <nav aria-label="Menu dashboard Admin" className="flex flex-col gap-0.5 px-2">
      {SUPER_ADMIN_NAV_GROUPS.map((group) => {
        const items = group.hrefs
          .map((href) => navItems.find((n) => n.href === href))
          .filter((n): n is (typeof navItems)[number] => Boolean(n));
        if (items.length === 0) return null;
        return (
          <div key={group.label} className="mt-4 first:mt-0">
            {iconOnly ? (
              <div aria-hidden className="mx-3 mb-1.5 h-px bg-white/15" />
            ) : (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-soft/90">{group.label}</p>
            )}
            <div className="flex flex-col gap-0.5">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  aria-label={iconOnly ? item.label : undefined}
                  title={iconOnly ? item.label : undefined}
                  className={cn(
                    "flex items-center rounded-lg text-sm transition-all duration-200 active:scale-[0.98]",
                    iconOnly ? "justify-center px-0 py-2" : "gap-2.5 px-3 py-1.5 font-medium",
                    isActive(item.href) ? "bg-gradient-to-r from-royal to-cyan-soft/70 font-semibold text-white shadow-lg shadow-royal/40" : "text-slate-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                  {!iconOnly && <span className="truncate">{item.label}</span>}
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );

  if (isHybridAdmin) {
    const currentNavItem =
      [...navItems]
        .filter((i) => i.href !== "/admin" && pathname?.startsWith(i.href))
        .sort((a, b) => b.href.length - a.href.length)[0] ?? navItems.find((i) => i.href === "/admin");
    const currentLabel = currentNavItem?.label ?? "Dashboard utama";
    const quickSource = isSuperAdmin
      ? SUPER_ADMIN_QUICK_NAV
      : [
          { href: "/admin", label: "Dasbor" },
          { href: "/admin/berita", label: "Berita" },
          { href: "/admin/galeri", label: "Galeri" },
          { href: "/admin/pengumuman", label: "Info" },
        ];
    const quickItems = quickSource
      .map((q) => ({ ...q, item: navItems.find((n) => n.href === q.href) }))
      .filter((q): q is typeof q & { item: (typeof navItems)[number] } => Boolean(q.item));
    const dockClass = (active: boolean) =>
      cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[9px] font-bold leading-none transition-all duration-300",
        active ? "bg-gradient-to-br from-royal to-cyan-soft text-white shadow-md shadow-royal/40" : "text-slate-300 hover:bg-white/10 hover:text-white"
      );
    const renderQuickLink = (q: (typeof quickItems)[number]) => {
      const Icon = q.item.icon;
      return (
        <Link key={q.href} href={q.href} aria-current={isActive(q.href) ? "page" : undefined} className={dockClass(isActive(q.href))}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
          <span>{q.label}</span>
        </Link>
      );
    };
    const logoutButton = (iconOnly: boolean) => (
      <button
        type="button"
        aria-label={iconOnly ? "Keluar" : undefined}
        title={iconOnly ? "Keluar" : undefined}
        onClick={async () => { clearSession(); window.location.href = "/admin/login"; }}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
      >
        <LogOut className="h-4 w-4 shrink-0" aria-hidden /> {!iconOnly && "Keluar"}
      </button>
    );

    return (
      <div className="portal-theme min-h-screen bg-cream">
        <aside aria-label="Navigasi Admin (hybrid)" className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col theme-sidebar transition-[width] duration-300 md:flex", navCollapsed ? "w-20" : "w-64")}>
          <div className={cn("flex h-16 items-center border-b border-sidebar-border", navCollapsed ? "justify-center px-2" : "gap-3 px-4")}>
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-0.5"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={36} height={36} className="h-full w-full object-contain" /></span>
            {!navCollapsed && (
              <div className="min-w-0 leading-tight">
                <p className="text-sm font-bold text-white">Dashboard Admin</p>
                <p className="truncate text-[11px] uppercase tracking-wider text-cyan-soft">SMP Empat Lima 3 · {isSuperAdmin ? "Super Admin" : "Admin"}</p>
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto overflow-x-hidden py-3">{renderGroupedNav(navCollapsed)}</div>
          <div className="border-t border-sidebar-border p-3">
            {!navCollapsed && (
              <div className="mb-2 flex items-center gap-2.5 px-1">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white" aria-hidden><UserRound className="h-4 w-4" /></span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-sm font-semibold text-white">{superAdminName || hybridRoleLabel}</span>
                  <span className="block text-[11px] text-cyan-soft">{hybridRoleLabel}</span>
                </span>
              </div>
            )}
            {navCollapsed ? (
              <div className="flex flex-col items-center gap-1">
                <Link href="/" aria-label="Kembali ke website utama" title="Kembali ke website utama" className="grid h-10 w-10 place-items-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" aria-hidden /></Link>
                <Link href="/akun" aria-label="Profil & Pengaturan Akun" title="Profil & Pengaturan Akun" className="grid h-10 w-10 place-items-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white"><UserRound className="h-4 w-4" aria-hidden /></Link>
                <span className="w-full">{logoutButton(true)}</span>
              </div>
            ) : (
              <>
                <Link href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" aria-hidden /> Kembali ke website utama</Link>
                <Link href="/akun" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><UserRound className="h-4 w-4" aria-hidden /> Profil & Pengaturan Akun</Link>
                {logoutButton(false)}
              </>
            )}
          </div>
        </aside>

        <div className={cn("transition-[padding] duration-300", navCollapsed ? "md:pl-20" : "md:pl-64")}>
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-white/90 px-4 shadow-[0_12px_32px_-20px_rgba(10,21,51,0.4)] backdrop-blur lg:h-16 lg:px-6">
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-royal via-cyan-soft to-orange-soft" />
            <div className="flex min-w-0 items-center gap-2">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Buka semua menu dashboard" className="lg:hidden"><Menu className="h-5 w-5" /></Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 overflow-y-auto theme-sidebar p-0 text-white">
                  <SheetTitle className="sr-only">Menu dashboard Admin</SheetTitle>
                  <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-0.5"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={36} height={36} className="h-full w-full object-contain" /></span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-sm font-bold">Dashboard Admin</span>
                      <span className="block truncate text-[11px] text-cyan-soft">SMP Empat Lima 3 Kedungpring</span>
                      <span className="block truncate text-[11px] font-semibold text-white">{superAdminName || hybridRoleLabel}</span>
                    </span>
                  </div>
                  <div className="py-3">{renderGroupedNav(false)}</div>
                  <div className="border-t border-sidebar-border p-3">
                    <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" aria-hidden /> Kembali ke website utama</Link>
                    <Link href="/akun" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><UserRound className="h-4 w-4" aria-hidden /> Profil & Pengaturan Akun</Link>
                    {logoutButton(false)}
                  </div>
                </SheetContent>
              </Sheet>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={navCollapsed ? "Perluas navigasi" : "Perkecil navigasi"}
                aria-expanded={!navCollapsed}
                title={navCollapsed ? "Perluas navigasi" : "Perkecil navigasi"}
                onClick={toggleNavCollapsed}
                className="hidden md:inline-flex"
              >
                {navCollapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden /> : <PanelLeftClose className="h-5 w-5" aria-hidden />}
              </Button>
              <Button variant="ghost" size="icon" aria-label="Kembali" asChild><Link href="/admin"><ChevronLeft className="h-5 w-5" /></Link></Button>
              <div className="hidden min-w-0 leading-tight sm:block">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Dashboard Admin</p>
                <p className="truncate text-sm font-bold text-navy-deep">{currentLabel}</p>
              </div>
              <div className="relative hidden max-w-xs flex-1 lg:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input type="search" placeholder="Cari konten…" aria-label="Cari konten dashboard" className="w-full rounded-lg border bg-cream py-2 pl-9 pr-3 text-sm" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border bg-cream px-2.5 py-1 text-xs font-medium text-navy-deep sm:inline-flex" title="Terhubung ke Supabase — peran dari profil server"><span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden /> Terhubung Supabase</span>
              <AdminNotifications />
              <span className="hidden text-right leading-tight sm:block">
                <span className="block max-w-[10rem] truncate text-xs font-semibold text-navy-deep">{superAdminName || hybridRoleLabel}</span>
                <span className="block text-[11px] text-muted-foreground">{hybridRoleLabel}</span>
              </span>
              <AccountMenu loginPath="/admin/login" />
            </div>
          </header>
          <div className="p-4 pb-28 md:pb-6 lg:p-6">{children}</div>
        </div>

        <nav aria-label="Navigasi cepat Admin" className="fixed inset-x-2.5 bottom-2 z-40 md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <div className="relative rounded-[1.35rem] bg-navy-deep/95 shadow-2xl shadow-navy-deep/50 ring-1 ring-white/15 backdrop-blur-xl">
            <div aria-hidden className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-soft to-transparent" />
            <div className="flex items-stretch justify-around px-1.5 pb-1.5 pt-2">
              {quickItems.slice(0, 2).map(renderQuickLink)}
              <button type="button" aria-label="Buka semua menu dashboard" aria-expanded={open} onClick={() => setOpen(true)} className={dockClass(open)}>
                <LayoutGrid className="h-[18px] w-[18px]" aria-hidden />
                <span>Menu</span>
              </button>
              {quickItems.slice(2).map(renderQuickLink)}
            </div>
          </div>
        </nav>
        <SessionGuard loginPath="/admin/login" variant="dark" />
      </div>
    );
  }

  return (
    <div className="portal-theme min-h-screen bg-cream">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col theme-sidebar lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
          <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-white p-0.5"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={36} height={36} className="h-full w-full object-contain" /></span>
          <div className="leading-tight"><p className="text-sm font-bold text-white">Dashboard Admin</p><p className="text-[11px] uppercase tracking-wider text-cyan-soft">SMP Empat Lima 3</p></div>
        </div>
        <div className="flex-1 overflow-y-auto py-3">{NavList}</div>
        <div className="border-t border-sidebar-border p-3">
          <div className="flex flex-col gap-1"><Link href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><Home className="h-4 w-4" aria-hidden /> Kembali ke website utama</Link><Link href="/akun" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><UserRound className="h-4 w-4" aria-hidden /> Profil & Pengaturan Akun</Link></div>
          <button type="button" onClick={async () => { clearSession(); window.location.href = "/admin/login"; }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" aria-hidden /> Keluar</button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-white/90 px-4 lg:h-16 shadow-[0_12px_32px_-20px_rgba(10,21,51,0.4)] backdrop-blur lg:px-6">
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-royal via-cyan-soft to-orange-soft" />
          <div className="flex items-center gap-2">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Buka menu dashboard" className="lg:hidden"><Menu className="h-5 w-5" /></Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 overflow-y-auto theme-sidebar p-0 text-white">
                <SheetTitle className="sr-only">Menu dashboard</SheetTitle>
                <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
                  <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-white p-0.5"><Image src="/images/logo-sekolah.png" alt="Logo sekolah" width={36} height={36} className="h-full w-full object-contain" /></span>
                  <p className="text-sm font-bold">Dashboard Admin</p>
                </div>
                <div className="py-3">{NavList}</div>
                <div className="border-t border-sidebar-border p-3">
                  <Link href="/akun" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><UserRound className="h-4 w-4" aria-hidden /> Profil & Pengaturan Akun</Link>
                  <button type="button" onClick={async () => { clearSession(); window.location.href = "/admin/login"; }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" aria-hidden /> Keluar</button>
                </div>
              </SheetContent>
            </Sheet>
            <Button variant="ghost" size="icon" aria-label="Kembali" asChild><Link href="/admin"><ChevronLeft className="h-5 w-5" /></Link></Button>
            <div className="relative hidden max-w-xs flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input type="search" placeholder="Cari konten…" aria-label="Cari konten dashboard" className="w-full rounded-lg border bg-cream py-2 pl-9 pr-3 text-sm" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border bg-cream px-2.5 py-1 text-xs font-medium text-navy-deep sm:inline-flex" title={live ? "Terhubung ke Supabase — peran dari profil server" : "Mode simulasi (belum ada sesi Supabase)"}><span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden /> {live ? "Terhubung Supabase" : "Mode simulasi"}</span>
            <AdminNotifications />
            <span className="hidden text-right leading-tight sm:block"><span className="block text-xs font-semibold text-navy-deep">Admin</span><span className="block text-[11px] text-muted-foreground">{isRestricted ? "Admin" : "Super Administrator"}{live ? "" : " (simulasi)"}</span></span>
            <AccountMenu loginPath="/admin/login" />
          </div>
        </header>
        <div className="p-4 lg:p-6">{children}</div>
      </div>
      <SessionGuard loginPath="/admin/login" variant="dark" />
    </div>
  );
}
