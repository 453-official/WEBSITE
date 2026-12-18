"use client";
import Link from "next/link";
import { Home, LogOut, RefreshCw } from "lucide-react";
import { useAutoLogout } from "@/hooks/use-auto-logout";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** Kembali ke website utama. */
export function BackToSite({ className }: { className?: string }) {
  return <Link href="/" className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-cream ${className ?? ""}`}><Home className="h-4 w-4" aria-hidden /> Kembali ke website utama</Link>;
}

/** Auto-logout pada tidak aktif + peringatan + perlu login ulang. */
export function SessionGuard({ loginPath, idleMs, warnMs, variant = "light" }: { loginPath: string; idleMs?: number; warnMs?: number; variant?: "light" | "dark" }) {
  const { warning, secondsLeft, stayActive, logout } = useAutoLogout({ loginPath, idleMs, warnMs });
  return (
    <Dialog open={warning} onOpenChange={(o) => { if (!o) stayActive(); }}>
      <DialogContent className="max-w-md" data-variant={variant}>
        <DialogTitle className="flex items-center gap-2">Sesi akan berakhir</DialogTitle>
        <p className="text-sm text-muted-foreground">Anda tidak aktif atau meninggalkan aplikasi terlalu lama. Demi keamanan, Anda akan <strong>keluar otomatis</strong> dan perlu <strong>login kembali</strong>. Waktu tersisa <strong className="text-navy-deep">{secondsLeft}s</strong>.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" /> Keluar sekarang</Button><Button onClick={stayActive}><RefreshCw className="h-4 w-4" /> Tetap masuk</Button></div>
      </DialogContent>
    </Dialog>
  );
}
