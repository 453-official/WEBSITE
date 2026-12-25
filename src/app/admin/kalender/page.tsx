"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCrud } from "@/components/admin/admin-kit";
import { CalendarImport } from "@/components/admin/calendar-import";
import { CalendarView } from "@/components/school/calendar-view";
import { Card } from "@/components/ui/card";
import { MOCK_EVENTS } from "@/lib/data/content";
import { calendarAdapter, type CalendarRow } from "@/lib/services/content-adapters";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { CalendarEvent } from "@/types";

const EMPTY: CalendarRow = { id: "", title: "", date: "", category: "", visibility: "public", description: "", color: "#1e4fd6" };

export default function Page() {
  const configured = isSupabaseConfigured();
  const [events, setEvents] = useState<CalendarEvent[]>(configured ? [] : [...MOCK_EVENTS]);

  const reload = useCallback(() => {
    if (!configured) return;
    calendarAdapter.list()
      .then((rows) => setEvents(rows))
      .catch(() => setEvents([])); // gagal: keadaan kosong jujur, bukan contoh
  }, [configured]);

  useEffect(() => { reload(); }, [reload]);

  return (<><AdminPageHeader title="Kalender kegiatan" description="Kelola agenda kegiatan sekolah. Tersimpan ke Supabase." action={configured ? <CalendarImport existing={events} onImported={reload} /> : undefined} />
    <Card className="mb-6 border bg-white p-4"><CalendarView events={events} /></Card>
    <AdminCrud<CalendarRow & Record<string, unknown>> config={{ storageKey: "admin.kalender", seed: MOCK_EVENTS as (CalendarRow & Record<string, unknown>)[], titleField: "title", addLabel: "Kegiatan", newItem: () => ({ ...EMPTY }), searchKeys: ["title", "category"],
      adapter: configured ? (calendarAdapter as unknown as import("@/components/admin/admin-kit").CrudAdapter<CalendarRow & Record<string, unknown>>) : undefined,
      columns: [{ key: "title", label: "Kegiatan" }, { key: "date", label: "Tanggal" }, { key: "category", label: "Kategori" }],
      fields: [{ key: "title", label: "Judul", required: true }, { key: "date", label: "Tanggal", type: "date", required: true }, { key: "endDate", label: "Tanggal selesai", type: "date" }, { key: "category", label: "Kategori" }, { key: "visibility", label: "Visibilitas (public=publik, private=internal)", type: "select", options: ["public", "private"] }, { key: "description", label: "Deskripsi", type: "textarea" }, { key: "color", label: "Warna (hex)", placeholder: "#1e4fd6" }] }} /></>);
}
