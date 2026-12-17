/** Cerita beranda: postingan singkat yang hanya tampil selama 1×24 jam. */
export interface StoryItem {
  id: string;
  caption: string;
  mediaUrl: string;
  kind: "image" | "video";
  url: string;
  publishedAt: string;
  expiresAt: string;
}

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;
/** Durasi maksimum video cerita: 10 menit (600 detik). */
export const STORY_VIDEO_MAX_SECONDS = 10 * 60;

export function isVideoMediaUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
}

/** Sisa umur cerita, mis. "Berakhir dalam 12j 30m" / "Berakhir dalam 45 menit". */
export function storyRemainingLabel(expiresAt: string): string {
  const ms = Date.parse(expiresAt) - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return "Berakhir";
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `Berakhir dalam ${minutes} menit`;
  return minutes > 0 ? `Berakhir dalam ${hours}j ${minutes}m` : `Berakhir dalam ${hours} jam`;
}
