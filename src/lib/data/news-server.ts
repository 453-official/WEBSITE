import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NewsArticle } from "@/types";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/env";
import { PUBLISHED_NEWS } from "@/lib/data/news";
import { NEWS_COLUMNS, isUuid, rowToNews, type NewsRow } from "@/lib/data/news-db";
import { createServerSupabase } from "@/lib/supabase/server";

export interface NewsResult {
  articles: NewsArticle[];
  source: "supabase" | "mock";
}

/** Klien anon tanpa cookie — aman untuk baca konten publik (tunduk RLS). */
function anonClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

const sortDesc = (a: NewsArticle, b: NewsArticle) => (a.publishedAt < b.publishedAt ? 1 : -1);
const mockArticles = (): NewsArticle[] => [...PUBLISHED_NEWS].sort(sortDesc);

export async function getPublishedNews(): Promise<NewsResult> {
  const sb = anonClient();
  if (!sb) return { articles: mockArticles(), source: "mock" };
  const { data, error } = await sb
    .from("news")
    .select(NEWS_COLUMNS)
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) return { articles: [], source: "supabase" };
  return { articles: ((data ?? []) as unknown as NewsRow[]).map(rowToNews), source: "supabase" };
}

export async function getNewsBySlug(slug: string): Promise<{ article?: NewsArticle; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (sb) {
    const { data, error } = await sb
      .from("news")
      .select(NEWS_COLUMNS)
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (!error) {
      return data ? { article: rowToNews(data as unknown as NewsRow), source: "supabase" } : { source: "supabase" };
    }
    return { source: "supabase" };
  }
  return { article: PUBLISHED_NEWS.find((n) => n.slug === slug), source: "mock" };
}

/** Untuk halaman admin (butuh sesi login; RLS tetap berlaku). */
export async function getNewsByIdForAdmin(id: string): Promise<NewsArticle | undefined> {
  const mock = PUBLISHED_NEWS.find((n) => n.id === id);
  if (!isUuid(id)) return mock;
  const sb = await createServerSupabase();
  if (!sb) return mock;
  const { data, error } = await sb.from("news").select(NEWS_COLUMNS).eq("id", id).maybeSingle();
  if (error || !data) return undefined;
  return rowToNews(data as unknown as NewsRow);
}
