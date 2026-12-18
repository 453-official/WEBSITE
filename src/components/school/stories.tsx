"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ExternalLink, Play, Share2, X } from "lucide-react";
import { Container } from "@/components/school/common";
import { confirmLeave } from "@/components/school/social-viewer";
import { STORY_VIDEO_MAX_SECONDS, storyRemainingLabel, type StoryItem } from "@/lib/stories";
import { SITE } from "@/lib/site";

/**
 * Cerita beranda (1×24 jam): baris lingkaran yang dapat digeser + penampil layar penuh.
 * Bila tidak ada cerita aktif, komponen tidak menampilkan apa pun (tidak ada ruang kosong).
 */
export function StoriesSection({ stories }: { stories: StoryItem[] }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const scrollBy = (dir: 1 | -1) => {
    scrollRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  useEffect(() => {
    if (typeof window === "undefined" || stories.length === 0) return;
    const id = new URLSearchParams(window.location.search).get("story");
    if (!id) return;
    const idx = stories.findIndex((s) => s.id === id);
    if (idx >= 0) queueMicrotask(() => setOpenIndex(idx));
  }, [stories]);

  if (stories.length === 0) return null;

  return (
    <section aria-label="Cerita sekolah" className="border-b bg-white py-6">
      <Container>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Cerita</p>
            <h2 className="text-xl font-bold text-navy-deep">Cerita Terbaru</h2>
          </div>
          <span className="hidden shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 sm:inline-block">
            Hilang dalam 1×24 jam
          </span>
          {stories.length > 1 && (
            <div className="flex shrink-0 gap-2 sm:hidden">
              <button type="button" onClick={() => scrollBy(-1)} aria-label="Geser cerita ke kiri" className="grid h-9 w-9 place-items-center rounded-full border bg-white text-navy-deep shadow-sm">
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" onClick={() => scrollBy(1)} aria-label="Geser cerita ke kanan" className="grid h-9 w-9 place-items-center rounded-full border bg-white text-navy-deep shadow-sm">
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
          )}
        </div>

        <div className={`relative mt-4 ${stories.length > 1 ? "sm:px-12" : ""}`}>
          {stories.length > 1 && (
            <>
              <button type="button" onClick={() => scrollBy(-1)} aria-label="Geser cerita ke kiri" className="absolute left-0 top-10 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border bg-white text-navy-deep shadow-md sm:grid">
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" onClick={() => scrollBy(1)} aria-label="Geser cerita ke kanan" className="absolute right-0 top-10 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border bg-white text-navy-deep shadow-md sm:grid">
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          )}
          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto scroll-smooth pb-1 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Daftar cerita, geser untuk melihat lainnya"
          >
            {stories.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => setOpenIndex(idx)}
                className="group w-20 shrink-0 snap-start text-center focus:outline-none"
                aria-label={`Lihat cerita: ${story.caption || "Cerita sekolah"}`}
              >
                <span className="relative mx-auto block h-20 w-20 rounded-full bg-[linear-gradient(45deg,#f59e42,#1e4fd6,#5cc8f2)] p-[3px] transition-transform group-hover:scale-[1.03]">
                  <span className="relative block h-full w-full overflow-hidden rounded-full border-2 border-white bg-navy-deep">
                    {story.kind === "video" ? (
                      <video src={`${story.mediaUrl}#t=0.1`} muted playsInline preload="none" className="h-full w-full object-cover" aria-hidden />
                    ) : (
                      <Image src={story.mediaUrl} alt="" fill sizes="80px" className="object-cover" />
                    )}
                    {story.kind === "video" && (
                      <span className="absolute bottom-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white" aria-hidden>
                        <Play className="h-3 w-3" />
                      </span>
                    )}
                  </span>
                </span>
                <span className="mt-1.5 block truncate text-xs text-muted-foreground">
                  {story.caption.trim() ? story.caption.trim().split("\n")[0] : (Number.isNaN(Date.parse(story.publishedAt)) ? "Cerita" : new Date(story.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Jakarta" }))}
                </span>
              </button>
            ))}
          </div>
        </div>
      </Container>

      {openIndex !== null && (
        <StoryViewer
          stories={stories}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onNavigate={setOpenIndex}
        />
      )}
    </section>
  );
}

export function StoryViewer({
  stories,
  index,
  onClose,
  onNavigate,
}: {
  stories: StoryItem[];
  index: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const story = stories[index];
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const [videoDurationSec, setVideoDurationSec] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isVideo = story?.kind === "video";
  // Foto: 5 detik. Video: mengikuti durasi aslinya (maksimal 10 menit),
  // supaya video yang lebih panjang dari 8 detik tidak terpotong.
  const duration = isVideo
    ? Math.round(Math.min(Math.max(videoDurationSec ?? 60, 1), STORY_VIDEO_MAX_SECONDS) * 1000)
    : 5000;

  const goNext = useCallback(() => {
    if (index < stories.length - 1) onNavigate(index + 1);
    else onClose();
  }, [index, stories.length, onNavigate, onClose]);

  const goPrev = useCallback(() => {
    if (progress > 15) setProgress(0);
    else if (index > 0) onNavigate(index - 1);
    else setProgress(0);
  }, [progress, index, onNavigate]);

  const shareStory = useCallback(async () => {
    if (!story) return;
    const shareUrl = `${window.location.origin}/media-sosial?story=${encodeURIComponent(story.id)}`;
    const title = "Cerita SMP Empat Lima 3 Kedungpring";
    const text = story.caption?.trim() || "Lihat pembaruan cerita dari SMP Empat Lima 3 Kedungpring.";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url: shareUrl });
        return;
      }
    } catch {
      // pengguna batal / share tidak tersedia -> fallback salin
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Salin tautan cerita ini:", shareUrl);
    }
  }, [story]);

  // Reset per cerita saat berpindah: menyesuaikan state saat nilai berubah
  // (pola resmi React) alih-alih setState sinkron di dalam effect.
  const storyKey = `${index}:${story?.id ?? ""}`;
  const [lastStoryKey, setLastStoryKey] = useState(storyKey);
  if (lastStoryKey !== storyKey) {
    setLastStoryKey(storyKey);
    setProgress(0);
    setPaused(false);
  }

  useEffect(() => {
    if (paused || isVideo) return;
    const step = 100 / (duration / 100);
    const t = setInterval(() => setProgress((p) => Math.min(100, p + step)), 100);
    return () => clearInterval(t);
  }, [paused, isVideo, duration, index, story?.id]);

  // Video: progress mengikuti posisi putar aktual hingga durasi penuh
  // (dibatasi 10 menit); selesai putar -> lanjut cerita berikutnya.
  const handleVideoTime = useCallback(() => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    const capped = Math.min(v.duration, STORY_VIDEO_MAX_SECONDS);
    if (v.duration > STORY_VIDEO_MAX_SECONDS && v.currentTime >= STORY_VIDEO_MAX_SECONDS) {
      v.pause();
      goNext();
      return;
    }
    setProgress(Math.min(100, (v.currentTime / capped) * 100));
  }, [goNext]);

  useEffect(() => {
    if (progress >= 100) goNext();
  }, [progress, goNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [goNext, goPrev, onClose]);

  if (!story) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={`Cerita ${index + 1} dari ${stories.length}`} className="fixed inset-0 z-[90] flex flex-col bg-black/95 text-white">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-4">
        <div className="flex gap-1.5" aria-hidden>
          {stories.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              <span
                className="block h-full bg-white transition-[width] duration-100 ease-linear"
                style={{ width: `${i < index ? 100 : i === index ? progress : 0}%` }}
              />
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image src="/images/logo-sekolah.webp" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold">{SITE.name}</p>
              <p className="text-xs text-white/70">{storyRemainingLabel(story.expiresAt)}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => void shareStory()} aria-label="Bagikan tautan cerita" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20">
              <Share2 className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{copied ? "Tautan disalin" : "Bagikan"}</span>
            </button>
            <button type="button" onClick={onClose} aria-label="Tutup cerita" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <div
        className="relative mx-auto w-full max-w-3xl flex-1 select-none overflow-hidden"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        {story.kind === "video" ? (
          <video
            key={story.id}
            ref={videoRef}
            src={story.mediaUrl}
            autoPlay
            muted
            controls
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              setVideoDurationSec(Number.isFinite(d) && d > 0 ? d : null);
            }}
            onTimeUpdate={handleVideoTime}
            onEnded={goNext}
            className="absolute inset-0 h-full w-full object-contain"
            aria-label={story.caption || "Video cerita sekolah"}
          />
        ) : (
          <Image key={story.id} src={story.mediaUrl} alt={story.caption || "Cerita sekolah"} fill sizes="(max-width: 768px) 100vw, 768px" className="object-contain" priority />
        )}

        <button type="button" onClick={goPrev} aria-label="Cerita sebelumnya" className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" />
        <button type="button" onClick={goNext} aria-label="Cerita berikutnya" className="absolute inset-y-0 right-0 w-1/3 cursor-e-resize" />

        {(story.caption.trim() || (story.url && story.url.startsWith("http"))) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-5 pt-14">
            {story.caption.trim() && <p className="whitespace-pre-line text-sm leading-relaxed sm:text-base">{story.caption}</p>}
            {story.url && story.url.startsWith("http") && (
              <button
                type="button"
                onClick={() => { if (confirmLeave(story.url)) window.open(story.url, "_blank", "noopener,noreferrer"); }}
                className="pointer-events-auto mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-navy-deep"
              >
                Kunjungi tautan <ExternalLink className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>

      <p className="pb-4 pt-2 text-center text-xs text-white/60">Sentuh kiri/kanan untuk berpindah cerita • {index + 1} dari {stories.length}</p>
    </div>
  );
}
