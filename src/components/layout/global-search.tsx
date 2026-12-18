"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, FileText, Image as ImageIcon, Megaphone, CalendarDays, Layers, Trophy, Building2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { NAV_ITEMS } from "@/lib/site";

interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  type: "Halaman" | "Berita" | "Pengumuman" | "Kegiatan" | "Galeri" | "Program" | "Prestasi" | "Fasilitas";
}

const ICONS: Record<SearchResult["type"], typeof FileText> = {
  Halaman: FileText,
  Berita: FileText,
  Pengumuman: Megaphone,
  Kegiatan: CalendarDays,
  Galeri: ImageIcon,
  Program: Layers,
  Prestasi: Trophy,
  Fasilitas: Building2,
};

function collectPages(): SearchResult[] {
  const out: SearchResult[] = [{ id: "home", title: "Beranda", href: "/", type: "Halaman" }];
  const walk = (items: typeof NAV_ITEMS, prefix = "") => {
    for (const item of items) {
      out.push({ id: prefix + item.href, title: item.label, href: item.href, type: "Halaman" });
      if (item.children) walk(item.children, prefix + item.href + ">");
    }
  };
  walk(NAV_ITEMS);
  out.push({ id: "media-sosial", title: "Media Sosial", href: "/media-sosial", type: "Halaman" });
  return out;
}

interface RemoteResults {
  news: { slug: string; title: string; category: string }[];
  announcements: { id: string; title: string; type: string }[];
  programs: { slug: string; title: string; category: string }[];
  calendar: { id: string; title: string; date: string; category: string }[];
  albums: { slug: string; title: string; category: string }[];
  achievements: { slug: string; title: string; category: string }[];
  facilities: { id: string; name: string; category: string }[];
}

const EMPTY_REMOTE: RemoteResults = { news: [], announcements: [], programs: [], calendar: [], albums: [], achievements: [], facilities: [] };

const PROGRAM_HREF: Record<string, string> = {
  Intrakurikuler: "/program/intrakurikuler",
  Kokurikuler: "/program/kokurikuler",
  Ekstrakurikuler: "/program/ekstrakurikuler",
  "Kegiatan Keagamaan": "/program/keagamaan",
  "Pembinaan Karakter": "/program/pembinaan-karakter",
  "Kegiatan Sosial": "/program/kegiatan-sosial",
  "Program Kesehatan Sekolah": "/program/kesehatan-sekolah",
};

export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<{ q: string; data: RemoteResults; simulated: boolean }>({ q: "", data: EMPTY_REMOTE, simulated: false });
  const [loading, setLoading] = useState(false);
  const pages = useMemo(() => collectPages(), []);

  // Konten terbit nyata dari /api/search (Supabase); halaman menu tetap lokal.
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        const json = (await res.json()) as { results?: RemoteResults; simulated?: boolean };
        setRemote({ q, data: { ...EMPTY_REMOTE, ...(json.results ?? {}) }, simulated: Boolean(json.simulated) });
      } catch {
        /* abaikan: hasil lokal tetap tampil */
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [query, open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: SearchResult[] = [];
    for (const p of pages) if (p.title.toLowerCase().includes(q)) out.push(p);

    const r = remote.q === q && q.length >= 2 ? remote.data : EMPTY_REMOTE;
    for (const n of r.news)
      out.push({ id: `news-${n.slug}`, title: n.title, subtitle: `Berita · ${n.category}`, href: `/berita/${n.slug}`, type: "Berita" });
    for (const a of r.announcements)
      out.push({ id: `ann-${a.id}`, title: a.title, subtitle: `Pengumuman · ${a.type}`, href: "/pengumuman", type: "Pengumuman" });
    for (const e of r.calendar)
      out.push({ id: `cal-${e.id}`, title: e.title, subtitle: `Kegiatan · ${e.category}`, href: "/akademik/kalender-akademik", type: "Kegiatan" });
    for (const a of r.albums)
      out.push({ id: `alb-${a.slug}`, title: a.title, subtitle: `Galeri · ${a.category}`, href: `/galeri/${a.slug}`, type: "Galeri" });
    for (const p of r.programs)
      out.push({ id: `prog-${p.slug}`, title: p.title, subtitle: `Program · ${p.category}`, href: PROGRAM_HREF[p.category] ?? "/program", type: "Program" });
    for (const a of r.achievements)
      out.push({ id: `ach-${a.slug}`, title: a.title, subtitle: `Prestasi · ${a.category}`, href: `/prestasi/${a.slug}`, type: "Prestasi" });
    for (const f of r.facilities)
      out.push({ id: `fac-${f.id}`, title: f.name, subtitle: `Fasilitas · ${f.category}`, href: "/profil/fasilitas", type: "Fasilitas" });

    return out.slice(0, 40);
  }, [query, pages, remote]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[12%] max-w-2xl translate-y-0 gap-0 p-0">
        <DialogTitle className="sr-only">Pencarian global</DialogTitle>
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari berita, pengumuman, kegiatan, galeri, program, prestasi…"
            aria-label="Kata kunci pencarian"
            className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden rounded border px-1.5 py-0.5 text-xs text-muted-foreground sm:inline">Esc</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2" role="listbox" aria-label="Hasil pencarian">
          {query.trim() === "" ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              Ketik kata kunci untuk mencari di seluruh situs. Tekan <kbd className="rounded border px-1">Ctrl</kbd>+<kbd className="rounded border px-1">K</kbd> kapan saja.
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              {loading ? "Mencari…" : remote.simulated && remote.q === query.trim() ? "Pencarian konten belum dikonfigurasi di server ini." : `Tidak ada hasil untuk “${query}”.`}
            </p>
          ) : (
            <ul className="grid gap-0.5">
              {results.map((r) => {
                const Icon = ICONS[r.type];
                return (
                  <li key={`${r.type}-${r.id}`}>
                    <Link
                      href={r.href}
                      onClick={() => onOpenChange(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-royal" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.title}</span>
                        {r.subtitle && <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
