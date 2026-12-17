import type { Metadata } from "next";
import { Container, PageHero, SimulatedBadge } from "@/components/school/common";
import { SocialBrowser } from "@/components/school/social-browser";
import { getActiveStories, getSocialData } from "@/lib/data/site-server";

export const revalidate = 60;
export const metadata: Metadata = { title: "Media Sosial", description: "Media sosial resmi SMP Empat Lima 3 Kedungpring: akun dan postingan terbaru sekolah." };

export default async function Page() {
  const [{ accounts, posts, source }, stories] = await Promise.all([getSocialData(), getActiveStories()]);
  return (
    <>
      <PageHero kicker="Terhubung" title="Media Sosial" description="Semua konten media sosial sekolah dalam satu tempat." crumbs={[{ label: "Media Sosial" }]} image="/images/gallery.svg" />
      <Container className="py-12">
        {source === "mock" && <div className="mb-5"><SimulatedBadge label="Konten simulasi — bukan postingan akun resmi" /></div>}
        <SocialBrowser accounts={accounts} posts={posts} stories={stories} />
      </Container>
    </>
  );
}
