import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tombol peralihan satu klik portal → SiKANDA 45-3.
 * Memakai /api/sso/quick-login: sesi portal diperiksa di server, lalu
 * aplikasi membuka alur PKCE-nya sendiri tanpa layar SSO tambahan.
 * Tampil konsisten di seluruh dashboard peran yang berhak.
 */
export function SikandaSwitch({ className, label = "Buka SiKANDA 45-3" }: { className?: string; label?: string }) {
  return (
    <a
      href="/api/sso/quick-login?app=epresensi"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-royal to-cyan-soft px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]",
        className,
      )}
    >
      {label}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </a>
  );
}
