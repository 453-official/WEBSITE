"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Clock, Play } from "lucide-react";
import { SectionHeading } from "@/components/school/common";
import { SocialPostCard } from "@/components/school/social";
import { SocialAccountViewer } from "@/components/school/social-viewer";
import { StoryViewer } from "@/components/school/stories";
import { storyRemainingLabel, type StoryItem } from "@/lib/stories";
import type { SocialPlatformInfo, SocialPost } from "@/types";

const PLATFORMS = ["Semua", "instagram", "facebook", "youtube", "tiktok", "lainnya"];
const PLATFORM_LABELS: Record<string, string> = {
  Semua: "Semua platform",
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  tiktok: "TikTok",
  lainnya: "Lainnya",
};

export function SocialBrowser({ accounts, posts, stories = [] }: { accounts: SocialPlatformInfo[]; posts: SocialPost[]; stories?: StoryItem[] }) {
  const [platform, setPlatform] = useState("Semua");
  const [type, setType] = useState<"Semua" | "image" | "video">("Semua");
  const [openStoryIndex, setOpenStoryIndex] = useState<number | null>(null);

  // Buka cerita dari tautan berbagi (?story=<id>) agar pembaruan bisa dibagikan.
  useEffect(() => {
    if (stories.length === 0) return;
    const id = new URLSearchParams(window.location.search).get("story");
    if (!id) return;
    const idx = stories.findIndex((s) => s.id === id);
    if (idx >= 0) queueMicrotask(() => setOpenStoryIndex(idx));
  }, [stories]);

  const filtered = useMemo(
    () => posts.filter((p) => (platform === "Semua" || p.platform === platform) && (type === "Semua" || p.type === type)),
    [posts, platform, type],
  );

  const visibleAccounts = accounts.filter((a) => a.enabled);
  const newPlatforms = [...new Set(posts.map((p) => p.platform))];
  const hasStories = stories.length > 0;

  return (
    <>
      <section className="mb-10" aria-label="Akun media sosial resmi">
        <SectionHeading kicker="Akun Resmi" title="Akun Media Sosial Sekolah" description="Tekan ikon akun untuk melihat pratinjaunya di situs ini." className="mb-5" />
        <SocialAccountViewer accounts={visibleAccounts} newPlatforms={newPlatforms} />
      </section>

      <section aria-label="Cerita dan konten terbaru">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <SectionHeading
            kicker="Social Media Feed"
            title="Konten Terbaru"
          />
          {posts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="soc-platform">Platform</label>
              <select id="soc-platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm">{PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABELS[p] ?? p}</option>)}</select>
              <label className="sr-only" htmlFor="soc-type">Jenis</label>
              <select id="soc-type" value={type} onChange={(e) => setType(e.target.value as typeof type)} className="rounded-lg border bg-background px-3 py-2 text-sm"><option value="Semua">Foto & video</option><option value="image">Foto</option><option value="video">Video</option></select>
            </div>
          )}
        </div>

        {hasStories && (
          <div className="mb-8">
            <h3 className="mb-3 flex flex-wrap items-center gap-2 text-base font-bold text-navy-deep">
              Cerita yang sedang aktif
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">Hilang dalam 1×24 jam</span>
            </h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {stories.map((story, idx) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setOpenStoryIndex(idx)}
                  className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-navy-deep text-left shadow-sm transition-all duration-300 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-royal active:scale-[0.98]"
                  aria-label={`Lihat cerita: ${story.caption.trim() || "Cerita sekolah"}`}
                >
                  {story.kind === "video" ? (
                    <video src={`${story.mediaUrl}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" aria-hidden />
                  ) : (
                    <Image src={story.mediaUrl} alt={story.caption || "Cerita sekolah"} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  )}
                  {story.kind === "video" && (
                    <span className="absolute inset-0 grid place-items-center" aria-hidden>
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                        <Play className="ml-0.5 h-5 w-5" />
                      </span>
                    </span>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">Cerita</span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 pt-10">
                    <span className="block line-clamp-2 text-sm font-semibold leading-snug text-white">{story.caption.trim() || "Cerita sekolah"}</span>
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-white/80">
                      <Clock className="h-3 w-3 shrink-0" aria-hidden /> {storyRemainingLabel(story.expiresAt)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {posts.length > 0 ? (
          filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed bg-cream/60 px-4 py-8 text-center text-sm text-muted-foreground">
              Tidak ada postingan dalam 3 hari terakhir untuk filter ini.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((p) => <SocialPostCard key={p.id} post={p} />)}</div>
          )
        ) : hasStories ? null : (
          <div className="rounded-2xl border border-dashed bg-cream/60 px-4 py-10 text-center">
            <p className="font-bold text-navy-deep">Belum ada cerita atau postingan terbaru</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Cerita dan postingan terbaru akan tampil di sini setelah diterbitkan admin.
            </p>
          </div>
        )}
      </section>

      {openStoryIndex !== null && (
        <StoryViewer stories={stories} index={openStoryIndex} onClose={() => setOpenStoryIndex(null)} onNavigate={setOpenStoryIndex} />
      )}
    </>
  );
}
