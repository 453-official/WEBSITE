import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Trophy, Users } from "lucide-react";
import { getAchievementBySlug } from "@/lib/data/content-server";
import { Container, Breadcrumbs } from "@/components/school/common";
import { Badge } from "@/components/ui/badge";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { item } = await getAchievementBySlug(slug);
  return item ? { title: item.title, description: item.description } : { title: "Prestasi tidak ditemukan" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { item: a } = await getAchievementBySlug(slug);
  if (!a) notFound();

  return (
    <Container className="max-w-3xl py-10">
      <Breadcrumbs items={[{ label: "Prestasi", href: "/prestasi" }, { label: a.title }]} className="mb-5" />
      {a.category && <Badge variant="outline" className="mb-3 border-royal/30 text-royal">{a.category}</Badge>}
      <h1 className="text-3xl font-bold tracking-tight text-navy-deep">{a.title}</h1>
      <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-2xl border bg-muted"><Image src={a.photo || "/images/achievement.svg"} alt={a.title} fill sizes="(max-width: 768px) 100vw, 768px" className="object-cover" priority /></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm"><Users className="h-4 w-4 text-royal" aria-hidden /><span><span className="block text-xs text-muted-foreground">Nama siswa / tim</span><span className="font-semibold">{a.studentName || "-"}</span></span></div>
        <div className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm"><Trophy className="h-4 w-4 text-royal" aria-hidden /><span><span className="block text-xs text-muted-foreground">Tingkat</span><span className="font-semibold">{a.level || "-"}</span></span></div>
        <div className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm"><CalendarDays className="h-4 w-4 text-royal" aria-hidden /><span><span className="block text-xs text-muted-foreground">Tanggal</span><span className="font-semibold">{a.date ? new Date(a.date).toLocaleDateString("id-ID") : "-"}</span></span></div>
      </div>
      <p className="mt-6 whitespace-pre-line leading-relaxed text-muted-foreground">{a.description}</p>
      <div className="mt-8 border-t pt-6"><Link href="/prestasi" className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden /> Kembali ke Prestasi</Link></div>
    </Container>
  );
}
