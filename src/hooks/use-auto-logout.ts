"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/supabase/sign-in";

const SESSION_KEYS = ["smp453.admin.role", "smp453.student.session", "smp453.wali.session", "smp453.kepala.session", "smp453.guru.session", "smp453.waka.session", "smp453.viewer.session"];
const LAST_ACTIVE_KEY = "smp453.lastActiveAt";

export interface AutoLogoutOptions {
  /** total idle timeout ms (default 5 menit) */
  idleMs?: number;
  /** show warning ms before timeout (default 60s) */
  warnMs?: number;
  /** login path to redirect after logout */
  loginPath: string;
  /** redirect fn */
  onLogout?: () => void;
}

export function clearSession() {
  if (typeof window === "undefined") return;
  for (const k of SESSION_KEYS) { try { window.localStorage.removeItem(k); } catch {} }
  try { window.localStorage.removeItem(LAST_ACTIVE_KEY); } catch {}
  void signOut().catch(() => {}); // cabut sesi Supabase bila aktif
}

function readLastActive(): number {
  if (typeof window === "undefined") return 0;
  try { const v = Number(window.localStorage.getItem(LAST_ACTIVE_KEY) ?? ""); return Number.isFinite(v) ? v : 0; } catch { return 0; }
}

function writeLastActive(ts: number) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LAST_ACTIVE_KEY, String(ts)); } catch {}
}

export function useAutoLogout({ idleMs = 5 * 60 * 1000, warnMs = 60 * 1000, loginPath, onLogout }: AutoLogoutOptions) {
  const [warning, setWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(warnMs / 1000));
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastWrite = useRef(0);

  const logout = useCallback(() => {
    clearSession();
    onLogout?.();
    if (typeof window !== "undefined") { window.location.href = loginPath; }
  }, [loginPath, onLogout]);

  // Menyiapkan timer saja (tanpa setState) agar aman dipanggil dari body effect.
  const arm = useCallback(() => {
    const now = Date.now();
    // Persist last activity (throttled) so closing/leaving the app enforces the session timeout on return.
    if (now - lastWrite.current > 5000) { writeLastActive(now); lastWrite.current = now; }
    if (idleTimer.current) clearTimeout(idleTimer.current); if (warnTimer.current) clearTimeout(warnTimer.current); if (tick.current) clearInterval(tick.current);
    warnTimer.current = setTimeout(() => { setWarning(true); setSecondsLeft(Math.ceil(warnMs / 1000)); tick.current = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000); }, Math.max(0, idleMs - warnMs));
    idleTimer.current = setTimeout(logout, idleMs);
  }, [idleMs, warnMs, logout]);

  const reset = useCallback(() => {
    setWarning(false); setSecondsLeft(Math.ceil(warnMs / 1000));
    arm();
  }, [arm, warnMs]);

  useEffect(() => {
    const expired = () => {
      const last = readLastActive();
      return last > 0 && Date.now() - last > idleMs;
    };
    // If the app was stopped/left longer than the session timeout, log out immediately on return.
    if (expired()) { logout(); return; }
    // Fresh session (no stamp yet): start the clock from now.
    if (!readLastActive()) writeLastActive(Date.now());

    const onActivity = () => reset();
    const onVisible = () => {
      if (document.visibilityState === "hidden") {
        // App is being left/stopped: record the moment so the timeout is enforced on next open.
        writeLastActive(Date.now());
        lastWrite.current = Date.now();
        return;
      }
      // Returning to the app: enforce timeout for the time spent away.
      if (expired()) { logout(); return; }
      reset();
    };
    const onPageShow = () => { if (expired()) logout(); else reset(); };
    const onHide = () => { writeLastActive(Date.now()); };

    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    window.addEventListener("focus", onPageShow);
    arm();
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      window.removeEventListener("focus", onPageShow);
      if (idleTimer.current) clearTimeout(idleTimer.current); if (warnTimer.current) clearTimeout(warnTimer.current); if (tick.current) clearInterval(tick.current);
    };
  }, [arm, reset, logout, idleMs]);

  return { warning, secondsLeft, stayActive: reset, logout };
}
