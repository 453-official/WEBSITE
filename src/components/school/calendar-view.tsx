"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarEvent } from "@/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function toKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function CalendarView({ events }: { events: CalendarEvent[] }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("Semua");

  const categories = useMemo(() => ["Semua", ...Array.from(new Set(events.map((e) => e.category)))], [events]);
  const filtered = categoryFilter === "Semua" ? events : events.filter((e) => e.category === categoryFilter);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    // Monday-first grid
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: { date: Date | null; key: string }[] = [];
    for (let i = 0; i < startOffset; i++) list.push({ date: null, key: `pad-start-${i}` });
    for (let d = 1; d <= daysInMonth; d++) list.push({ date: new Date(year, month, d), key: toKey(new Date(year, month, d)) });
    while (list.length % 7 !== 0) list.push({ date: null, key: `pad-end-${list.length}` });
    return list;
  }, [cursor]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of filtered) {
      const start = new Date(e.date);
      const rawEnd = e.endDate ? new Date(e.endDate) : start;
      const end = rawEnd.getTime() >= start.getTime() ? rawEnd : start;
      const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      let guard = 0;
      while (cur.getTime() <= last.getTime() && guard < 370) {
        const k = toKey(cur);
        map.set(k, [...(map.get(k) ?? []), e]);
        cur.setDate(cur.getDate() + 1);
        guard++;
      }
    }
    return map;
  }, [filtered]);

  const todayKey = toKey(new Date());
  const selectedEvents = selected ? eventsByDay.get(selected) ?? [] : [];

  const upcoming = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    // Pakai rentang efektif: mulai dari tanggal mulai; bila tanggal selesai
    // valid (>= mulai) pakai itu, bila tidak (data lama keliru) abaikan.
    // Ini menjaga kegiatan mendatang tetap tampil meski endDate salah.
    const effectiveEnd = (e: CalendarEvent) => {
      const start = new Date(e.date).getTime();
      if (!e.endDate) return start;
      const end = new Date(e.endDate).getTime();
      return Number.isFinite(end) && end >= start ? end : start;
    };
    return filtered
      .filter((e) => effectiveEnd(e) >= today.getTime())
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(0, 8);
  }, [filtered]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
      <div className="rounded-2xl border bg-card p-4 sm:p-5">
        {/* Filter kategori */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="cal-cat">Filter kategori</label>
          <select id="cal-cat" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {/* Month nav */}
        <div className="mb-4 flex items-center justify-between">
          <Button variant="outline" size="icon" aria-label="Bulan sebelumnya" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
          <p className="font-bold text-navy-deep">{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</p>
          <Button variant="outline" size="icon" aria-label="Bulan berikutnya" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        {/* Grid */}
        <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`Kalender ${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`}>
          {DAYS.map((d) => <div key={d} className="py-1 text-xs font-semibold text-muted-foreground" role="columnheader">{d}</div>)}
          {cells.map((cell) => {
            if (!cell.date) return <div key={cell.key} className="aspect-square" aria-hidden />;
            const dayEvents = eventsByDay.get(cell.key) ?? [];
            const isToday = cell.key === todayKey;
            const isSelected = selected === cell.key;
            return (
              <button
                key={cell.key}
                type="button"
                role="gridcell"
                onClick={() => setSelected(cell.key)}
                aria-label={`${cell.date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}${dayEvents.length ? `, ${dayEvents.length} kegiatan` : ""}`}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center rounded-lg border border-transparent text-sm transition-colors hover:border-royal/40 hover:bg-royal/5",
                  isToday && "border-royal bg-royal/10 font-bold",
                  isSelected && "bg-royal text-white hover:bg-royal"
                )}
              >
                <span>{cell.date.getDate()}</span>
                {dayEvents.length > 0 && (
                  <span className="mt-0.5 flex gap-0.5" aria-hidden>
                    {dayEvents.slice(0, 3).map((e, i) => <span key={i} className={cn("h-1.5 w-1.5 rounded-full", isSelected ? "bg-white" : "")} style={{ background: isSelected ? undefined : e.color ?? "#1e4fd6" }} />)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {/* Selected day */}
        <div className="mt-4 min-h-[3rem] border-t pt-4" aria-live="polite">
          {selected ? (
            selectedEvents.length ? (
              <ul className="grid gap-2">
                {selectedEvents.map((e) => (
                  <li key={e.id} className="text-sm"><p className="font-semibold text-navy-deep">{e.title}</p><p className="text-xs text-muted-foreground">{e.category}{e.description ? ` · ${e.description}` : ""}</p></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Tidak ada kegiatan pada tanggal ini.</p>
          ) : <p className="text-sm text-muted-foreground">Pilih tanggal untuk melihat kegiatan.</p>}
        </div>
      </div>

      {/* Kegiatan mendatang */}
      <aside className="rounded-2xl border bg-card p-5">
        <h3 className="font-bold text-navy-deep">Kegiatan Mendatang</h3>
        {upcoming.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Belum ada kegiatan.</p> : (
          <ul className="mt-4 grid gap-3">
            {upcoming.map((e) => {
              const d = new Date(e.date);
              return (
                <li key={e.id} className="flex gap-3">
                  <span className="w-12 shrink-0 rounded-lg border bg-cream p-1 text-center">
                    <span className="block text-base font-bold leading-none text-royal">{d.getDate()}</span>
                    <span className="block text-[10px] uppercase text-muted-foreground">{MONTHS[d.getMonth()].slice(0, 3)}</span>
                  </span>
                  <span className="min-w-0"><span className="block text-sm font-semibold leading-snug text-navy-deep">{e.title}</span><span className="block text-xs text-muted-foreground">{e.category}</span></span>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
