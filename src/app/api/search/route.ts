import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Pencarian global atas konten terbit nyata (Supabase service role, server-only).
 * Hanya baris berstatus published; tanpa data contoh. Kata kunci dibersihkan
 * dari wildcard/kurung agar aman di filter PostgREST ilike/or.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const empty = { news: [], announcements: [], programs: [], calendar: [], albums: [], achievements: [], facilities: [] };
  if (q.length < 2) return NextResponse.json({ results: empty });
  const sb = createAdminSupabase();
  if (!sb) return NextResponse.json({ results: empty, simulated: true });

  const clean = q.replace(/[%_\\(),]/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length < 2) return NextResponse.json({ results: empty });
  const like = `%${clean}%`;

  const isPrivateVisibility = (v: unknown) => ["private", "privat", "internal"].includes(String(v ?? "").trim().toLowerCase());

  const queryAnnouncements = async () => {
    const first = await sb.from("announcements").select("id,title,type,visibility,audience").eq("status", "published").ilike("title", like).limit(10);
    const rows = first.error
      ? (await sb.from("announcements").select("id,title,type").eq("status", "published").ilike("title", like).limit(10)).data ?? []
      : first.data ?? [];
    return rows.filter((r) => !isPrivateVisibility((r as Record<string, unknown>).visibility));
  };
  const queryCalendar = async () => {
    const first = await sb.from("calendar_events").select("id,title,date,category,visibility").ilike("title", like).order("date", { ascending: true }).limit(10);
    const rows = first.error
      ? (await sb.from("calendar_events").select("id,title,date,category").ilike("title", like).order("date", { ascending: true }).limit(10)).data ?? []
      : first.data ?? [];
    return rows.filter((r) => !isPrivateVisibility((r as Record<string, unknown>).visibility));
  };

  const [news, annData, programs, calendarData, albums, achievements, facilities] = await Promise.all([
    sb.from("news").select("slug,title,category").eq("status", "published").or(`title.ilike.${like},summary.ilike.${like}`).limit(10),
    queryAnnouncements(),
    sb.from("programs").select("slug,title,category").eq("status", "published").ilike("title", like).limit(10),
    queryCalendar(),
    sb.from("gallery_albums").select("slug,title,category").eq("status", "published").ilike("title", like).limit(10),
    sb.from("achievements").select("slug,title,category").eq("status", "published").ilike("title", like).limit(10),
    sb.from("facilities").select("id,name,category").eq("status", "published").ilike("name", like).limit(10),
  ]);

  return NextResponse.json({
    results: {
      news: news.data ?? [],
      announcements: annData,
      programs: programs.data ?? [],
      calendar: calendarData,
      albums: albums.data ?? [],
      achievements: achievements.data ?? [],
      facilities: facilities.data ?? [],
    },
  });
}
