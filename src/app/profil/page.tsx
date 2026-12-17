import { History, IdCard, Target, ScrollText, MessageSquareQuote, Network, Users, Building2 } from "lucide-react";
import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { Container, PageHero } from "@/components/school/common";
import { EditorialCategoryCards } from "@/components/school/editorial-category-cards";

export const metadata: Metadata = { title: "Profil Sekolah", description: `Profil ${SITE.name}: sejarah, identitas, visi misi, tujuan pendidikan, struktur organisasi, guru, dan fasilitas.` };

const SUBPAGES = [
  { label: "Sejarah Sekolah", href: "/profil/sejarah", icon: History, desc: "Perjalanan dan latar belakang sekolah." },
  { label: "Identitas Sekolah", href: "/profil/identitas", icon: IdCard, desc: "Data identitas dan naungan yayasan." },
  { label: "Visi dan Misi", href: "/profil/visi-misi", icon: Target, desc: "Arah dan komitmen pendidikan." },
  { label: "Tujuan Pendidikan", href: "/profil/tujuan-pendidikan", icon: ScrollText, desc: "Tujuan yang ingin dicapai." },
  { label: "Sambutan Kepala Sekolah", href: "/profil/sambutan-kepala-sekolah", icon: MessageSquareQuote, desc: `Kata sambutan ${SITE.principal}.` },
  { label: "Struktur Organisasi", href: "/profil/struktur-organisasi", icon: Network, desc: "Susunan kepemimpinan sekolah." },
  { label: "Guru Tetap Yayasan (GTY)", href: "/profil/guru", icon: Users, desc: "Daftar guru tetap yayasan." },
  { label: "Fasilitas Sekolah", href: "/profil/fasilitas", icon: Building2, desc: "Sarana dan prasarana pembelajaran." },
];

export default function ProfilPage() {
  return (
    <>
      <PageHero kicker="Profil Sekolah" title={SITE.name} description="Mengenal identitas, sejarah, visi misi, dan susunan sekolah." crumbs={[{ label: "Profil" }]} image="/images/foto-sekolah.webp" />
      <Container className="py-8">
        <EditorialCategoryCards kicker="Profil" items={SUBPAGES.map((s) => ({ href: s.href, label: s.label, description: s.desc, icon: s.icon }))} />
      </Container>
    </>
  );
}
