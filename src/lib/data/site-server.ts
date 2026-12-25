import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/env";
import { NAV_ITEMS, SITE } from "@/lib/site";
import { MOCK_PROGRAMS } from "@/lib/data/content";
import type { NavItem, SchoolProgram, SocialPlatformInfo, SocialPost } from "@/types";
import { isVideoMediaUrl, STORY_TTL_MS, type StoryItem } from "@/lib/stories";
import { sanitizePageAccessSettings, type PageVisibility } from "@/lib/access-registry";

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const bool = (v: unknown): boolean => v === true || v === "true";

function anonClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface SchoolProfileData {
  name: string;
  shortName: string;
  tagline: string;
  foundation: string;
  principalName: string;
  npsn: string;
  nisp: string;
  accreditation: string;
  kurikulum: string;
  address: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  provinsi: string;
  postalCode: string;
  phone: string;
  whatsapp: string;
  email: string;
  mapEmbedUrl: string;
  logoUrl: string;
  visi: string;
  misi: string[];
  sambutan: string;
}

const DEFAULT_PROFILE: SchoolProfileData = {
  name: SITE.name,
  shortName: SITE.shortName,
  tagline: SITE.tagline,
  foundation: SITE.foundation,
  principalName: SITE.principal,
  npsn: "",
  nisp: "",
  accreditation: "",
  kurikulum: "Kurikulum Merdeka",
  address: SITE.address.street,
  kelurahan: SITE.address.kelurahan,
  kecamatan: SITE.address.kecamatan,
  kota: SITE.address.kota,
  provinsi: SITE.address.provinsi,
  postalCode: SITE.address.postalCode,
  phone: "",
  whatsapp: "",
  email: "",
  mapEmbedUrl: "",
  logoUrl: "",
  visi: SITE.visi,
  misi: [],
  sambutan: "",
};

const getSchoolProfileImpl = async function getSchoolProfile(): Promise<{ profile: SchoolProfileData; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { profile: DEFAULT_PROFILE, source: "mock" };
  const { data, error } = await sb.from("school_profile").select("*").limit(1);
  if (error || !(data ?? []).length) return { profile: DEFAULT_PROFILE, source: "mock" };
  const r = data[0] as Row;
  const misiRaw = r.misi;
  const misi = Array.isArray(misiRaw) ? misiRaw.map((x) => String(x)) : [];
  return {
    source: "supabase",
    profile: {
      ...DEFAULT_PROFILE,
      name: str(r.name) || DEFAULT_PROFILE.name,
      shortName: str(r.short_name) || DEFAULT_PROFILE.shortName,
      tagline: str(r.tagline) || DEFAULT_PROFILE.tagline,
      foundation: str(r.foundation) || DEFAULT_PROFILE.foundation,
      principalName: str(r.principal_name) || DEFAULT_PROFILE.principalName,
      npsn: str(r.npsn),
      nisp: str(r.nisp),
      accreditation: str(r.accreditation),
      kurikulum: str(r.kurikulum) || DEFAULT_PROFILE.kurikulum,
      address: str(r.address) || DEFAULT_PROFILE.address,
      kelurahan: str(r.kelurahan) || DEFAULT_PROFILE.kelurahan,
      kecamatan: str(r.kecamatan) || DEFAULT_PROFILE.kecamatan,
      kota: str(r.kota) || DEFAULT_PROFILE.kota,
      provinsi: str(r.provinsi) || DEFAULT_PROFILE.provinsi,
      postalCode: str(r.postal_code) || DEFAULT_PROFILE.postalCode,
      // Nilai "-" pada isian lama dianggap kosong agar tidak tampil sebagai nomor.
      phone: str(r.phone).trim() === "-" ? "" : str(r.phone),
      whatsapp: str(r.whatsapp).trim() === "-" ? "" : str(r.whatsapp),
      email: str(r.email).trim() === "-" ? "" : str(r.email),
      // Hanya URL embed Google Maps yang sah dipakai sebagai iframe; selainnya
      // halaman kontak memakai embed pencarian alamat bawaan.
      mapEmbedUrl: (() => { const v = str(r.map_embed_url); return /^https:\/\//i.test(v) && v.includes("google") && v.includes("maps") ? v : ""; })(),
      logoUrl: str(r.logo_url),
      visi: str(r.visi) || DEFAULT_PROFILE.visi,
      misi,
      sambutan: str(r.sambutan),
    },
  };
}

export const getSchoolProfile = cache(getSchoolProfileImpl);


export interface TimelineItem { year: string; title: string; description: string }

export interface HomepageSettings {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  ctaPrimaryLabel: string;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: string;
  ctaSecondaryHref: string;
  sections: Record<string, boolean>;
  timeline: TimelineItem[];
}

export const DEFAULT_HOMEPAGE: HomepageSettings = {
  heroTitle: SITE.name,
  heroSubtitle: SITE.tagline,
  heroImage: "/images/foto-sekolah-hero.webp",
  ctaPrimaryLabel: "Daftar PPDB",
  ctaPrimaryHref: "/ppdb",
  ctaSecondaryLabel: "Profil Sekolah",
  ctaSecondaryHref: "/profil",
  sections: {},
  timeline: [],
};

const getHomepageSettingsImpl = async function getHomepageSettings(): Promise<{ settings: HomepageSettings; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { settings: DEFAULT_HOMEPAGE, source: "mock" };
  const { data, error } = await sb.from("homepage_settings").select("data").limit(1);
  if (error || !(data ?? []).length) return { settings: DEFAULT_HOMEPAGE, source: "mock" };
  const d = (data[0] as Row)?.data as Record<string, unknown> | undefined;
  if (!d) return { settings: DEFAULT_HOMEPAGE, source: "mock" };
  return {
    source: "supabase",
    settings: {
      ...DEFAULT_HOMEPAGE,
      heroTitle: str(d.heroTitle) || DEFAULT_HOMEPAGE.heroTitle,
      heroSubtitle: str(d.heroSubtitle) || DEFAULT_HOMEPAGE.heroSubtitle,
      heroImage: str(d.heroImage) || DEFAULT_HOMEPAGE.heroImage,
      ctaPrimaryLabel: str(d.ctaPrimaryLabel) || DEFAULT_HOMEPAGE.ctaPrimaryLabel,
      ctaPrimaryHref: str(d.ctaPrimaryHref) || DEFAULT_HOMEPAGE.ctaPrimaryHref,
      ctaSecondaryLabel: str(d.ctaSecondaryLabel) || DEFAULT_HOMEPAGE.ctaSecondaryLabel,
      ctaSecondaryHref: str(d.ctaSecondaryHref) || DEFAULT_HOMEPAGE.ctaSecondaryHref,
      sections: (d.sections as Record<string, boolean>) ?? {},
      timeline: Array.isArray(d.timeline)
        ? (d.timeline as Record<string, unknown>[]).map((t) => ({ year: str(t.year), title: str(t.title), description: str(t.description) })).filter((t) => t.year || t.title)
        : [],
    },
  };
}

export const getHomepageSettings = cache(getHomepageSettingsImpl);


export interface SiteSeo {
  title: string;
  description: string;
  keywords: string;
  ogImage: string;
  canonical: string;
}

const getSeoSettingsImpl = async function getSeoSettings(): Promise<SiteSeo | null> {
  const sb = anonClient();
  if (!sb) return null;
  const { data, error } = await sb.from("seo_settings").select("data").eq("scope", "global").limit(1);
  if (error || !(data ?? []).length) return null;
  const d = (data[0] as Row)?.data as Record<string, unknown> | undefined;
  if (!d) return null;
  return { title: str(d.title), description: str(d.description), keywords: str(d.keywords), ogImage: str(d.ogImage), canonical: str(d.canonical) };
}

export const getSeoSettings = cache(getSeoSettingsImpl);


const getNavigationImpl = async function getNavigation(): Promise<{ items: NavItem[]; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { items: NAV_ITEMS as NavItem[], source: "mock" };
  const { data, error } = await sb.from("navigation_items").select("*").eq("enabled", true).order("order_idx", { ascending: true });
  if (error) return { items: NAV_ITEMS as NavItem[], source: "mock" };
  const rows = (data ?? []) as Row[];
  if (!rows.length) return { items: NAV_ITEMS as NavItem[], source: "mock" };
  const byId = new Map<string, NavItem>();
  for (const r of rows) {
    byId.set(str(r.id), { id: str(r.id), label: str(r.label), href: str(r.href) || "/", enabled: bool(r.enabled), order: Number(r.order_idx ?? 0), target: str(r.target) || undefined, children: [] });
  }
  const roots: NavItem[] = [];
  for (const r of rows) {
    const item = byId.get(str(r.id))!;
    const parent = str(r.parent_id);
    if (parent && byId.has(parent)) byId.get(parent)!.children!.push(item);
    else roots.push(item);
  }
  for (const item of byId.values()) if (!item.children?.length) delete item.children;
  // Data menu di basis data tersimpan datar (parent_id kosong): gabungkan kembali
  // sub-menu bawaan (Profil/Akademik/Program) agar dropdown tetap muncul.
  const defaults = NAV_ITEMS as unknown as NavItem[];
  const childHrefsByParent = new Map<string, NavItem[]>();
  for (const d of defaults) {
    if (d.children?.length) childHrefsByParent.set(d.href, d.children);
  }
  const mergedRoots: NavItem[] = [];
  const consumedHrefs = new Set<string>();
  for (const root of roots) {
    const defaultsChildren = childHrefsByParent.get(root.href);
    if (defaultsChildren && !root.children?.length) {
      root.children = defaultsChildren.map((c) => ({ ...c }));
      for (const c of defaultsChildren) consumedHrefs.add(c.href);
    }
    mergedRoots.push(root);
  }
  const items = mergedRoots.filter((r) => !consumedHrefs.has(r.href));
  return { items, source: "supabase" };
}

export const getNavigation = cache(getNavigationImpl);


export interface PpdbSettingsData {
  academicYear: string;
  quotaNote: string;
  registrationUrl: string;
  contactNote: string;
  requirements: string[];
  flow: { title: string; description: string }[];
  faq: { q: string; a: string }[];
  schedule: { phase: string; start: string; end: string; description: string }[];
}

export async function getPpdbSettings(): Promise<{ settings: PpdbSettingsData | null; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { settings: null, source: "mock" };
  const { data, error } = await sb.from("ppdb_settings").select("*").limit(1);
  if (error || !(data ?? []).length) return { settings: null, source: "mock" };
  const r = data[0] as Row;
  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  return {
    source: "supabase",
    settings: {
      academicYear: str(r.academic_year),
      quotaNote: str(r.quota_note),
      registrationUrl: str(r.registration_url),
      contactNote: str(r.contact_note),
      requirements: arr(r.requirements).map((x) => String(x)),
      flow: arr(r.flow).map((x) => { const o = (x ?? {}) as Record<string, unknown>; return { title: str(o.title), description: str(o.description) }; }).filter((f) => f.title),
      faq: arr(r.faq).map((x) => { const o = (x ?? {}) as Record<string, unknown>; return { q: str(o.q), a: str(o.a) }; }).filter((f) => f.q),
      schedule: arr(r.schedule).map((x) => { const o = (x ?? {}) as Record<string, unknown>; return { phase: str(o.phase), start: str(o.start), end: str(o.end), description: str(o.description) }; }).filter((s) => s.phase),
    },
  };
}

export async function getPublishedPrograms(): Promise<{ items: SchoolProgram[]; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { items: MOCK_PROGRAMS, source: "mock" };
  const { data, error } = await sb.from("programs").select("*").eq("status", "published");
  if (error) return { items: [], source: "supabase" };
  const items = ((data ?? []) as Row[]).map((r): SchoolProgram => ({
    id: str(r.id),
    slug: str(r.slug),
    title: str(r.title),
    category: str(r.category),
    summary: str(r.summary),
    content: str(r.content),
    icon: str(r.icon) || undefined,
    schedule: str(r.schedule) || undefined,
    photo: str(r.photo_url) || undefined,
    field: str(r.field) || undefined,
    goal: str(r.goal) || undefined,
    pic: str(r.pic) || undefined,
    targetAudience: str(r.target_audience) || undefined,
    target: str(r.target) || undefined,
    indicator: str(r.indicator) || undefined,
    budget: str(r.budget) || undefined,
    executionStatus: str(r.execution_status) || undefined,
    evaluation: str(r.evaluation) || undefined,
    followUp: str(r.follow_up) || undefined,
    outcome: str(r.outcome) || undefined,
    constraints: str(r.constraints) || undefined,
    documentationUrl: str(r.documentation_url) || undefined,
    academicYear: str(r.academic_year) || undefined,
    status: "published",
    createdAt: "",
    updatedAt: "",
  })).filter((p) => p.executionStatus !== "Arsip");
  return { items, source: "supabase" };
}

const getSocialDataImpl = async function getSocialData(): Promise<{ accounts: SocialPlatformInfo[]; posts: SocialPost[]; source: "supabase" | "mock" }> {
  const sb = anonClient();
  if (!sb) return { accounts: [], posts: [], source: "mock" };
  // Feed media sosial hanya menampilkan postingan terbaru 3×24 jam terakhir.
  const feedCutoff = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const [a, p] = await Promise.all([
    sb.from("social_accounts").select("*").order("order_idx", { ascending: true }),
    sb.from("social_posts").select("*").gte("published_at", feedCutoff).order("published_at", { ascending: false }).limit(24),
  ]);
  // Bila DB terkonfigurasi, tampilkan data nyata dari DB (bisa kosong) — jangan
  // jatuh ke konten simulasi/mock agar situs hanya menampilkan konten resmi.
  if (a.error || p.error) return { accounts: [], posts: [], source: "supabase" };
  const accounts = ((a.data ?? []) as Row[]).map((r): SocialPlatformInfo => ({
    id: str(r.id),
    platform: (str(r.platform) as SocialPlatformInfo["platform"]) || "lainnya",
    label: str(r.label),
    url: str(r.url) || null,
    username: str(r.username) || null,
    enabled: bool(r.enabled),
    order: Number(r.order_idx ?? 0),
    showFeed: bool(r.show_feed),
    connectionStatus: (str(r.connection_status) as SocialPlatformInfo["connectionStatus"]) || "belum_dikonfigurasi",
  }));
  // Cerita (type="story") tidak ikut feed — hanya tampil di beranda selama 1×24 jam.
  const posts = ((p.data ?? []) as Row[]).filter((r) => str(r.type) !== "story").map((r): SocialPost => ({
    id: str(r.id),
    platform: (str(r.platform) as SocialPost["platform"]) || "lainnya",
    author: str(r.author),
    caption: str(r.caption),
    thumbnail: str(r.thumbnail_url) || ({ instagram: "/images/social/instagram.png", youtube: "/images/social/youtube.png", facebook: "/images/social/facebook.png", tiktok: "/images/social/tiktok.png" } as Record<string, string>)[str(r.platform)] || "/images/gallery.svg",
    url: str(r.url),
    publishedAt: str(r.published_at),
    type: (str(r.type) === "video" ? "video" : "image") as SocialPost["type"],
    likes: typeof r.likes === "number" ? r.likes : undefined,
    comments: typeof r.comments === "number" ? r.comments : undefined,
    isSimulation: bool(r.is_simulation),
  })).filter((post) => {
    const t = Date.parse(post.publishedAt);
    return !Number.isNaN(t) && t >= Date.now() - 3 * 24 * 60 * 60 * 1000;
  });
  return { accounts, posts, source: "supabase" };
}

export const getSocialData = cache(getSocialDataImpl);


/** Mode pemeliharaan situs (site_settings.maintenance_mode). */
const getMaintenanceModeImpl = async function getMaintenanceMode(): Promise<boolean> {
  const sb = anonClient();
  if (!sb) return false;
  try {
    const { data, error } = await sb.from("site_settings").select("maintenance_mode").limit(1);
    if (error) return false;
    return Boolean(((data ?? [])[0] as Row | undefined)?.maintenance_mode);
  } catch {
    return false;
  }
}

export const getMaintenanceMode = cache(getMaintenanceModeImpl);

/** Override visibilitas halaman dari Super Administrator (site_settings.data.pageAccessOverrides). */
const getPageAccessOverridesImpl = async function getPageAccessOverrides(): Promise<Record<string, PageVisibility>> {
  const sb = anonClient();
  if (!sb) return {};
  try {
    const { data, error } = await sb.from("site_settings").select("data").limit(1);
    if (error) return {};
    const row = ((data ?? [])[0] as Row | undefined)?.data as Record<string, unknown> | undefined;
    return sanitizePageAccessSettings({ overrides: row?.pageAccessOverrides }).overrides;
  } catch {
    return {};
  }
};

export const getPageAccessOverrides = cache(getPageAccessOverridesImpl);


/** Cerita beranda aktif: type="story" yang terbit dalam 1×24 jam terakhir. */
const getActiveStoriesImpl = async function getActiveStories(): Promise<StoryItem[]> {
  const sb = anonClient();
  if (!sb) return [];
  const cutoff = new Date(Date.now() - STORY_TTL_MS).toISOString();
  const { data, error } = await sb
    .from("social_posts")
    .select("*")
    .eq("type", "story")
    .gte("published_at", cutoff)
    .order("published_at", { ascending: false })
    .limit(30);
  if (error) return [];
  const now = Date.now();
  return ((data ?? []) as Row[])
    .map((r): StoryItem => {
      const publishedAt = str(r.published_at);
      const mediaUrl = str(r.thumbnail_url);
      return {
        id: str(r.id),
        caption: str(r.caption),
        mediaUrl,
        kind: isVideoMediaUrl(mediaUrl) ? "video" : "image",
        url: str(r.url),
        publishedAt,
        expiresAt: new Date(Date.parse(publishedAt) + STORY_TTL_MS).toISOString(),
      };
    })
    .filter((s) => s.mediaUrl && !Number.isNaN(Date.parse(s.publishedAt)) && Date.parse(s.expiresAt) > now);
}

export const getActiveStories = cache(getActiveStoriesImpl);

