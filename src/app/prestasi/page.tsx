import type { Metadata } from "next";
import { Container, PageHero } from "@/components/school/common";
import { AchievementBrowser } from "@/components/school/achievement-browser";
import { getPublishedAchievements } from "@/lib/data/content-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Prestasi", description: "Prestasi akademik, olahraga, seni, keagamaan, ekstrakurikuler, dan sekolah SMP Empat Lima 3 Kedungpring." };

export default async function Page() {
  const { items, source } = await getPublishedAchievements();
  return (
    <>
      <PageHero kicker="Prestasi" title="Prestasi" description="Prestasi akademik, olahraga, seni, keagamaan, ekstrakurikuler, dan sekolah." crumbs={[{ label: "Prestasi" }]} image="/images/achievement.svg" />
      <Container className="py-12">
        <AchievementBrowser achievements={items} source={source} />
      </Container>
    </>
  );
}
