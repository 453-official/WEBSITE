"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ExternalLink, X, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SocialIcon, PLATFORM_COLORS } from "@/components/school/social";
import type { SocialPlatform, SocialPlatformInfo } from "@/types";

/** Thumbnail resmi per platform (dibuat khusus untuk akun yang terunggah),
 *  dipakai sebagai pratinjau di dalam situs sesuai kebijakan embed tiap platform. */
export const SOCIAL_THUMBNAILS: Partial<Record<SocialPlatform, string>> = {
  instagram: "/images/social/instagram.png",
  youtube: "/images/social/youtube.png",
  facebook: "/images/social/facebook.png",
  tiktok: "/images/social/tiktok.png",
};

function youtubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  // channel/handle pages can't be embedded reliably; return null to show fallback.
  return null;
}

function canTryEmbed(platform: SocialPlatform, url: string): boolean {
  // YouTube video embeds work; most profile pages block framing. We still try
  // for youtube videos; others get a safe in-site panel with confirm-to-leave.
  if (platform === "youtube") return !!youtubeEmbed(url);
  return false;
}

export function confirmLeave(url: string): boolean {
  const host = (() => { try { return new URL(url).hostname; } catch { return url; } })();
  return window.confirm(
    `Anda akan membuka situs di luar website sekolah:\n${host}\n\nLanjutkan keluar dari situs sekolah?`
  );
}

export function ExternalAnchor({
  href,
  children,
  className,
  label,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        if (confirmLeave(href)) window.open(href, "_blank", "noopener,noreferrer");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (confirmLeave(href)) window.open(href, "_blank", "noopener,noreferrer");
        }
      }}
      aria-label={label}
    >
      {children}
    </a>
  );
}

export function SocialAccountViewer({ accounts, newPlatforms = [] }: { accounts: SocialPlatformInfo[]; newPlatforms?: string[] }) {
  const hasNew = (platform: string) => newPlatforms.includes(platform);
  const available = useMemo(() => accounts.filter((a) => a.enabled && a.url), [accounts]);
  const [activeId, setActiveId] = useState<string | null>(available[0]?.id ?? null);
  const active = available.find((a) => a.id === activeId) ?? available[0] ?? null;

  // `active` sudah jatuh ke available[0]; tidak perlu effect penyelaras.

  if (available.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada akun media sosial resmi yang dikonfirmasi.</p>;
  }

  const embed = active?.url && active.platform === "youtube" ? youtubeEmbed(active.url) : null;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Akun media sosial">
        {available.map((acc) => {
          const selected = acc.id === (active?.id ?? null);
          return (
            <button
              key={acc.id}
              role="tab"
              aria-selected={selected}
              type="button"
              onClick={() => setActiveId(acc.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${selected ? "border-royal bg-royal/10 text-royal" : "bg-white text-navy-deep hover:bg-cream"}`}
            >
              <span className="grid h-7 w-7 place-items-center rounded-md text-white" style={{ background: PLATFORM_COLORS[acc.platform] }}>
                <SocialIcon platform={acc.platform} />
              </span>
              {acc.label}
              {hasNew(acc.platform) && (
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-label="Ada postingan baru">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {active && (
        <Card className="overflow-hidden border bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-cream/60 px-4 py-3">
            <div className="min-w-0">
              <p className="font-bold text-navy-deep">{active.label} resmi sekolah</p>
              <p className="truncate text-xs text-muted-foreground">{active.username ? `@${active.username} · ` : ""}{active.url}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => { if (active.url && confirmLeave(active.url)) window.open(active.url, "_blank", "noopener,noreferrer"); }}
            >
              Buka di {active.label} <ExternalLink className="h-4 w-4" />
            </Button>
          </div>

          {embed ? (
            <div className="aspect-video w-full bg-black">
              <iframe src={embed} title={active.label} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
            </div>
          ) : (
            <div className="grid gap-4 p-6">
              {SOCIAL_THUMBNAILS[active.platform] && (
                <button
                  type="button"
                  onClick={() => { if (active.url && confirmLeave(active.url)) window.open(active.url, "_blank", "noopener,noreferrer"); }}
                  className="group block overflow-hidden rounded-2xl border bg-white text-left shadow-sm focus:outline-none focus:ring-2 focus:ring-royal"
                  aria-label={`Lihat ${active.label} resmi sekolah (persetujuan keluar situs)`}
                >
                  <span className="relative block aspect-video w-full bg-navy-deep">
                    <Image src={SOCIAL_THUMBNAILS[active.platform]!} alt={`Thumbnail ${active.label} resmi SMP Empat Lima 3 Kedungpring`} fill sizes="(max-width: 768px) 100vw, 900px" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                    {hasNew(active.platform) && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-lg">
                        <span className="relative flex h-2 w-2" aria-hidden>
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-80" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                        </span>
                        Postingan Baru
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="text-sm font-semibold text-navy-deep">Thumbnail {active.label} resmi sekolah</span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-royal px-3 py-1.5 text-xs font-semibold text-white">
                      <Play className="h-3.5 w-3.5" aria-hidden /> Lihat tayangan <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </span>
                </button>
              )}
              {hasNew(active.platform) && (
                <p role="status" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-800">
                  Ada postingan baru di {active.label} resmi sekolah. Isinya hanya dapat dibuka di platform resminya (kebijakan platform) — tekan <strong>Lihat tayangan</strong> untuk membukanya.
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Pratinjau akun resmi {active.label} sekolah. Tekan <strong className="text-navy-deep">Lihat tayangan</strong> untuk membukanya — Anda akan diminta persetujuan sebelum keluar dari situs sekolah.
              </p>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
