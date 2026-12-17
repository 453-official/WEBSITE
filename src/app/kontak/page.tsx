import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone, Music2 } from "lucide-react";
import { Facebook, Instagram, Youtube } from "@/components/school/brand-icons";
import { SITE } from "@/lib/site";
import { getSchoolProfile, getSocialData } from "@/lib/data/site-server";
import { Container, PageHero } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { ContactForm } from "@/components/school/contact-form";
export const metadata: Metadata = { title: "Kontak & Lokasi", description: `Kontak ${SITE.name}: alamat, WhatsApp, email, media sosial, peta lokasi, dan formulir pesan.` };
export const dynamic = "force-dynamic";

export default async function Page() {
  const [{ profile }, social] = await Promise.all([getSchoolProfile(), getSocialData()]);
  const addressLine = `${profile.address}, Ds. ${profile.kelurahan}, Kec. ${profile.kecamatan}, ${profile.kota}, ${profile.provinsi} ${profile.postalCode}, Indonesia`;
  const urlOf = (platform: string) => social.accounts.find((a) => a.platform === platform)?.url ?? null;
  const mapSrc = profile.mapEmbedUrl || "https://www.google.com/maps?q=SMP%20Empat%20Lima%203%20Kedungpring%20Lamongan&output=embed";
  return (
    <>
      <PageHero kicker="Kontak" title="Kontak & Lokasi" description="Hubungi sekolah dan kunjungi lokasi kami." crumbs={[{ label: "Kontak" }]} image="/images/foto-sekolah.webp" />
      <Container className="py-12">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Info kontak */}
          <div className="grid gap-4 content-start">
            <Card className="border bg-card p-5">
              <h2 className="font-bold text-navy-deep">Informasi Kontak</h2>
              <ul className="mt-4 grid gap-3 text-sm">
                <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>{addressLine}</span></li>
                <li className="flex items-start gap-2.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>WhatsApp: {profile.whatsapp || SITE.contact.whatsapp || <em className="text-muted-foreground">Belum tersedia</em>}</span></li>
                <li className="flex items-start gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>Telepon: {profile.phone || SITE.contact.phone || <em className="text-muted-foreground">Belum tersedia</em>}</span></li>
                <li className="flex items-start gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>Email: {profile.email || SITE.contact.email || <em className="text-muted-foreground">Belum tersedia</em>}</span></li>
              </ul>
              <div className="mt-4 rounded-lg bg-cream p-3 text-xs text-muted-foreground">{profile.whatsapp || profile.email || profile.phone ? "Kontak di atas adalah kontak resmi sekolah." : SITE.contact.note}</div>
            </Card>
            <Card className="border bg-card p-5">
              <h2 className="font-bold text-navy-deep">Media Sosial</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {[["Facebook", Facebook, urlOf("facebook")], ["Instagram", Instagram, urlOf("instagram")], ["YouTube", Youtube, urlOf("youtube")], ["TikTok", Music2, urlOf("tiktok")]].filter(([, , url]) => Boolean(url)).map(([label, Icon, url]) => {
                  const I = Icon as typeof Facebook;
                  return <a key={label as string} href={url as string} title={label as string} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:border-royal hover:text-royal"><I className="h-4 w-4" aria-hidden />{label as string}</a>;
                })}
                {["facebook", "instagram", "youtube", "tiktok"].every((p) => !urlOf(p)) && <p className="text-sm text-muted-foreground">Belum ada akun media sosial resmi yang dikonfirmasi.</p>}
              </div>
              <Link href="/media-sosial" className="mt-3 inline-block text-sm font-semibold text-royal hover:underline">Media sosial lainnya →</Link>
            </Card>
          </div>

          {/* Peta + form */}
          <div className="grid gap-6">
            <Card className="overflow-hidden border bg-card p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <iframe title="Peta lokasi SMP Empat Lima 3 Kedungpring" src={mapSrc} className="absolute inset-0 h-full w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
              <p className="p-3 text-xs text-muted-foreground">Peta lokasi sekolah.</p>
            </Card>
            <Card className="border bg-card p-5 sm:p-6"><h2 className="mb-4 font-bold text-navy-deep">Formulir Pesan</h2><ContactForm /></Card>
          </div>
        </div>
      </Container>
    </>
  );
}
