import type { Metadata } from "next";
import { PortalLogin } from "@/components/school/portal-login";
import { SITE } from "@/lib/site";
import { isSsoEnabled, loadAllSsoApps } from "@/lib/sso-app";
export const metadata: Metadata = { title: "Masuk — Portal Akun Terpadu", description: "Masuk ke akun portal SMP Empat Lima 3 Kedungpring.", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const [ssoEnabled, dbApps] = await Promise.all([
    isSsoEnabled().catch(() => true),
    loadAllSsoApps().catch(() => []),
  ]);
  const mapped = dbApps.map((a) => {
    const cfg = (a.config ?? {}) as { url?: string; description?: string; redirect_uris?: string[] };
    const url = (Array.isArray(cfg.redirect_uris) ? cfg.redirect_uris[0] : undefined) || cfg.url || undefined;
    return {
      name: a.name ?? "Aplikasi sekolah",
      description: cfg.description || a.kind || "Aplikasi sekolah terhubung",
      status: (a.status === "terhubung" ? "terhubung" : "segera") as "terhubung" | "segera",
      url: url?.replace("lordboymobile-design.github.io", "453-official.github.io"),
    };
  });
    // SiKANDA 45-3 (dulu E-PRESENSI): kenali dari registry portal, apa pun nama lamanya.
    const hasSikanda = mapped.some((a) => /sikanda|e-?presensi/i.test(a.name) || (a.url ?? "").toLowerCase().includes("github.io/sikanda"));
  const apps = [
    { name: `${SITE.shortName} — Website & CMS`, description: "Situs resmi & dashboard sekolah", status: "terhubung" as const, url: undefined as string | undefined },
    ...mapped,
    ...(hasSikanda ? [] : [{ name: "SiKANDA 45-3", description: "Sistem Informasi Kerja, Administrasi & Absensi", status: "terhubung" as const, url: "https://453-official.github.io/SiKANDA-45-3/" }]),
  ];
  return <PortalLogin apps={apps} ssoEnabled={ssoEnabled} />;
}
