"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { SITE } from "@/lib/site";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "smp453.pwa.install.dismissed";

/**
 * Chip "Pasang Aplikasi" — muncul saat browser menawarkan pemasangan PWA
 * (atau petunjuk iOS), dan hilang permanen bila ditutup pengguna.
 * Di dalam aplikasi terpasang (mode standalone) chip tidak tampil.
 */
export function PwaInstallChip() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(DISMISSED_KEY) === "1") return;
    } catch { /* abaikan */ }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const ua = window.navigator.userAgent || "";
    const isIos = /iphone|ipad|ipod/i.test(ua) && !(window.navigator as unknown as { standalone?: boolean }).standalone;
    if (isIos) {
      // setState ditunda ke microtask: bukan sinkron di body effect.
      queueMicrotask(() => { setIosHint(true); setVisible(true); });
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try { window.localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* abaikan */ }
    setVisible(false);
  };

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      if (choice?.outcome === "accepted") setVisible(false);
      setDeferred(null);
      return;
    }
    setShowHint((v) => !v);
  };

  return (
    <div className="fixed bottom-24 right-3 z-[60] w-64 sm:bottom-5 sm:right-5 sm:w-72" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="overflow-hidden rounded-2xl bg-navy-deep text-white shadow-2xl shadow-navy-deep/40 ring-1 ring-white/15">
        <div className="flex items-start gap-3 p-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-royal to-cyan-soft text-white">
            <Download className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">Pasang Aplikasi {SITE.shortName}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-300">Buka sistem tanpa bilah browser; aktivitas tetap live dan notifikasi masuk ke perangkat.</span>
          </span>
          <button type="button" onClick={dismiss} aria-label="Tutup tawaran aplikasi" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {showHint && iosHint && (
          <p className="flex items-start gap-2 px-3.5 pb-3 text-xs leading-relaxed text-cyan-100/90">
            <Share className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Di iPhone/iPad: ketuk tombol Bagikan, lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
          </p>
        )}
        <div className="px-3.5 pb-3.5">
          <button type="button" onClick={() => void install()} className="w-full rounded-xl bg-orange-soft px-4 py-2 text-sm font-bold text-navy-deep shadow transition hover:bg-orange-soft/90 active:scale-[0.98]">
            Pasang Aplikasi
          </button>
        </div>
      </div>
    </div>
  );
}
