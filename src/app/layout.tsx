import type { Metadata } from "next";
import { headers } from "next/headers";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { GlobalNoticePopup } from "@/components/layout/global-notice-popup";
import { PwaRegister } from "@/components/layout/pwa-register";
import { PwaInstallChip } from "@/components/layout/pwa-install-chip";
import { SITE } from "@/lib/site";
import { getMaintenanceMode, getNavigation, getSchoolProfile, getSeoSettings, getSocialData } from "@/lib/data/site-server";
import { createServerSupabase } from "@/lib/supabase/server";

/** True bila sesi saat ini milik Super Administrator (boleh melewati mode pemeliharaan). */
async function isSuperAdminSession(): Promise<boolean> {
  try {
    const sb = await createServerSupabase();
    if (!sb) return false;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return false;
    const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
    return (profile as { role?: string } | null)?.role === "administrator" && (profile as { active?: boolean } | null)?.active !== false;
  } catch {
    return false;
  }
}

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
});

const DEFAULT_KEYWORDS = [
  "SMP Empat Lima 3 Kedungpring",
  "SMP Kedungpring",
  "PPDB SMP Empat Lima 3 Kedungpring",
  "Sekolah Lamongan",
  "Yayasan Al-Ma'arif Nurul Huda Majenang",
];

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings().catch(() => null);
  // Canonical per halaman: middleware menitipkan path asli di x-pathname,
  // sehingga halaman tanpa metadata sendiri tidak semuanya menunjuk "/".
  const pathname = (await headers().catch(() => null))?.get("x-pathname") || "/";
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/$/, "");
  const title = seo?.title || `${SITE.name} (SMP 45 3) - Website Resmi`;
  const description = seo?.description || SITE.description;
  return {
  metadataBase: new URL(seo?.canonical || SITE.url),
  title: {
    default: title,
    template: `%s | ${SITE.shortName}`,
  },
  description,
  keywords: seo?.keywords ? seo.keywords.split(",").map((k) => k.trim()).filter(Boolean) : DEFAULT_KEYWORDS,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title,
    description,
    url: canonical,
    locale: "id_ID",
    images: [{ url: seo?.ogImage || "/images/foto-sekolah-hero.webp", alt: `${SITE.name} Kedungpring` }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  alternates: { canonical },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/web-app-manifest-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/web-app-manifest-512x512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ items: nav }, { profile }, socialData, maintenance] = await Promise.all([getNavigation(), getSchoolProfile(), getSocialData(), getMaintenanceMode()]);
  const socialAccounts = socialData.accounts.filter((a) => a.enabled && a.url);
  // Saat mode pemeliharaan aktif, chrome situs normal disembunyikan (middleware
  // mengarahkan halaman publik ke /maintenance); Super Administrator tetap melihat situs penuh.
  const showChrome = !maintenance || (await isSuperAdminSession());
  // URL resmi untuk data terstruktur (hindari localhost saat env belum diisi).
  const siteUrl = SITE.url.includes("localhost") ? "https://smp45-3kdp.web.id" : SITE.url.replace(/\/$/, "");
  const schoolJsonLd = {
    "@context": "https://schema.org",
    "@type": ["School", "EducationalOrganization"],
    name: "SMP Empat Lima 3 Kedungpring",
    alternateName: SITE.aliases,
    url: siteUrl,
    logo: `${siteUrl}/images/logo-sekolah.png`,
    image: `${siteUrl}/images/foto-sekolah-hero.webp`,
    description: SITE.description,
    identifier: { "@type": "PropertyValue", propertyID: "NPSN", value: SITE.npsn },
    address: {
      "@type": "PostalAddress",
      streetAddress: `${SITE.address.street}, Desa ${SITE.address.kelurahan}`,
      addressLocality: `Kedungpring, ${SITE.address.kota}`,
      addressRegion: SITE.address.provinsi,
      postalCode: SITE.address.postalCode,
      addressCountry: "ID",
    },
  };
  return (
    <html lang="id" className={`${inter.variable} ${jakarta.variable} h-full overflow-x-clip antialiased`}>
      <body className="min-h-screen flex flex-col overflow-x-clip bg-background text-foreground">
        {/* Terapkan preferensi mode gelap sebelum render agar tidak berkedip. Default terang. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('smp453-theme')==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}" }} />
        {/* Data terstruktur identitas sekolah untuk mesin pencari. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolJsonLd) }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-navy-deep focus:shadow-lg">
          Lewati ke konten utama
        </a>
        {showChrome && <SiteHeader nav={nav} />}
        <main id="main" className="flex-1">
          {children}
        </main>
        {showChrome && <SiteFooter nav={nav} contact={{ whatsapp: profile.whatsapp, email: profile.email, phone: profile.phone }} socialAccounts={socialAccounts} />}
        {showChrome && <BottomNav whatsapp={profile.whatsapp} />}
        <GlobalNoticePopup />
        <PwaRegister />
        <PwaInstallChip />
      </body>
    </html>
  );
}
