"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck2, Clock3, RefreshCw, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface AttendanceStatsData {
  source: "portal" | "epresensi" | "none";
  date: string;
  activeStudents: number;
  presentToday: number;
  lateToday: number;
  absentToday: number;
}

/**
 * Kartu statistik kehadiran E-PRESENSI khusus dashboard yang sudah login.
 * Sengaja TIDAK dipasang di halaman publik mana pun.
 */
export function AttendanceStats() {
  const [stats, setStats] = useState<AttendanceStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/admin/attendance-stats", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as AttendanceStatsData & { error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal memuat statistik.");
      setStats(data);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/attendance-stats", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as AttendanceStatsData & { error?: string };
        if (!res.ok) throw new Error(data.error || "Gagal memuat statistik.");
        if (active) setStats(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = stats
    ? [
        { label: "Siswa Aktif", value: stats.activeStudents, icon: Users },
        { label: "Hadir Hari Ini", value: stats.presentToday, icon: CalendarCheck2 },
        { label: "Terlambat", value: stats.lateToday, icon: Clock3 },
        { label: "Tidak Hadir", value: stats.absentToday, icon: UserCheck },
      ]
    : [];

  return (
    <Card className="border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-navy-deep">Statistik Kehadiran SiKANDA 45-3</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Khusus pengguna login portal — tidak ditampilkan ke publik.
            {stats?.source === "epresensi" && " Sumber: aplikasi SiKANDA 45-3."}
            {stats?.source === "portal" && " Sumber: database bersama portal."}
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden /> Muat ulang
        </Button>
      </div>
      {loading && !stats ? (
        <p className="mt-3 text-sm text-muted-foreground">Memuat statistik kehadiran…</p>
      ) : failed ? (
        <p className="mt-3 text-sm text-muted-foreground">Statistik kehadiran belum tersedia saat ini.</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-xl bg-cream px-4 py-3">
              <card.icon className="h-5 w-5 text-royal" aria-hidden />
              <p className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-navy-deep">{card.value}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{card.label}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
