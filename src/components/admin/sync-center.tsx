"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, Clock, History, Loader2, Plug, RefreshCw, RotateCcw, TriangleAlert, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ConnectedApp, SyncLog, SyncStatus } from "@/lib/services/sync-service";

const STATUS_META: Record<string, { label: string; cls: string; dot: string }> = {
  terhubung: { label: "Terhubung", cls: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
  nonaktif: { label: "Nonaktif", cls: "bg-slate-200 text-slate-700", dot: "bg-slate-400" },
  segera: { label: "Segera", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
};

const SYNC_META: Record<SyncStatus, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  berhasil: { label: "Berhasil", cls: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  gagal: { label: "Gagal", cls: "bg-red-100 text-red-800", icon: XCircle },
};

function formatTime(iso: string | null | undefined): string {
  if (!iso) return "belum pernah";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "belum pernah"
    : d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface SyncResponse {
  apps: ConnectedApp[];
  logs: SyncLog[];
}

export function SyncCenter() {
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [confirm, setConfirm] = useState<{ kind: "single" | "all"; appId?: string; appName?: string } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const fetchSync = useCallback(async (): Promise<SyncResponse> => {
    const res = await fetch("/api/admin/sync", { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as SyncResponse & { error?: string };
    if (!res.ok) throw new Error(data.error || "Gagal memuat status aplikasi.");
    return data;
  }, []);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const data = await fetchSync();
      setApps(data.apps ?? []);
      setLogs(data.logs ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat status aplikasi.");
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [fetchSync]);

  useEffect(() => {
    let active = true;
    fetchSync()
      .then((data) => {
        if (!active) return;
        setApps(data.apps ?? []);
        setLogs(data.logs ?? []);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Gagal memuat status aplikasi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchSync]);

  const lastResultByApp = useMemo(() => {
    const map: Record<string, SyncStatus> = {};
    for (const log of logs) {
      const appId = log.appId ?? apps.find((a) => a.name === log.sourceApp)?.id;
      if (appId && !map[appId]) map[appId] = log.status;
    }
    return map;
  }, [logs, apps]);

  const runCheck = useCallback(async (appId: string) => {
    setBusyIds((b) => ({ ...b, [appId]: true }));
    setError(null);
    try {
      const res = await fetch("/api/admin/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appId }),
      });
      const data = (await res.json().catch(() => ({}))) as { log?: SyncLog; reachable?: boolean; error?: string };
      if (!res.ok || !data.log) throw new Error(data.error || "Pemeriksaan koneksi gagal.");
      setLogs((l) => [data.log!, ...l.filter((x) => x.id !== data.log!.id)].slice(0, 50));
      if (data.reachable) {
        const at = data.log.time;
        setApps((list) => list.map((a) => (a.id === appId ? { ...a, lastSyncedAt: at } : a)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pemeriksaan koneksi gagal.");
    } finally {
      setBusyIds((b) => ({ ...b, [appId]: false }));
    }
  }, []);

  const confirmRun = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      if (confirm.kind === "single" && confirm.appId) {
        await runCheck(confirm.appId);
      } else {
        for (const app of apps.filter((a) => a.url.trim())) {
          // Berurutan agar log tercatat rapi, bukan spam paralel.
          await runCheck(app.id);
        }
      }
    } finally {
      setConfirmBusy(false);
      setConfirm(null);
    }
  };

  const connectedCount = apps.filter((a) => a.status === "terhubung").length;
  const lastLog = logs[0];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900" role="status">
        Status berasal dari registry <strong>Aplikasi Terhubung</strong> dan catatan pemeriksaan koneksi di database.
        Penarikan data antaraplikasi **belum aktif** — tombol di bawah hanya memeriksa konektivitas server aplikasi lalu mencatat hasilnya.
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span className="flex-1">{error}</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>Muat ulang</Button>
        </div>
      )}

      {loading && apps.length === 0 && logs.length === 0 ? (
        <Card className="border bg-white p-6 text-center text-sm text-muted-foreground">Memuat status aplikasi…</Card>
      ) : (
        <>
          {/* Ringkasan nyata dari registry + log */}
          <section aria-label="Ringkasan status sistem">
            <h2 className="mb-3 text-lg font-bold text-navy-deep">Ringkasan Status Sistem & Aplikasi Terhubung</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="border bg-white p-4"><div className="flex items-center gap-2 text-muted-foreground"><Plug className="h-4 w-4" aria-hidden /><span className="text-xs font-semibold uppercase">Aplikasi terdaftar</span></div><p className="mt-1 text-2xl font-bold text-navy-deep">{apps.length}</p></Card>
              <Card className="border bg-white p-4"><div className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4" aria-hidden /><span className="text-xs font-semibold uppercase">Status terhubung</span></div><p className="mt-1 text-2xl font-bold text-navy-deep">{connectedCount}</p></Card>
              <Card className="border bg-white p-4"><div className="flex items-center gap-2 text-muted-foreground"><Clock className="h-4 w-4" aria-hidden /><span className="text-xs font-semibold uppercase">Pemeriksaan terakhir</span></div><p className="mt-1 text-base font-bold leading-snug text-navy-deep">{lastLog ? formatTime(lastLog.time) : "Belum pernah"}</p></Card>
              <Card className="border bg-white p-4"><div className="flex items-center gap-2 text-muted-foreground"><Activity className="h-4 w-4" aria-hidden /><span className="text-xs font-semibold uppercase">Hasil terakhir</span></div><p className="mt-1.5">{lastLog ? <Badge className={`border-0 ${SYNC_META[lastLog.status].cls}`}>{SYNC_META[lastLog.status].label}</Badge> : <span className="text-sm font-semibold text-muted-foreground">Belum ada catatan</span>}</p></Card>
            </div>

            {apps.length === 0 ? (
              <Card className="mt-3 border border-dashed bg-white p-6 text-center">
                <p className="text-sm text-muted-foreground">Belum ada aplikasi terdaftar.</p>
                <Button asChild size="sm" className="mt-3"><Link href="/admin/aplikasi-terhubung">Daftar Aplikasi Terhubung</Link></Button>
              </Card>
            ) : (
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {apps.map((a) => {
                  const st = STATUS_META[a.status] ?? { label: a.status || "—", cls: "bg-slate-200 text-slate-700", dot: "bg-slate-400" };
                  const busy = Boolean(busyIds[a.id]);
                  const last = lastResultByApp[a.id];
                  const LastIcon = last ? SYNC_META[last].icon : null;
                  return (
                    <Card key={a.id} className="border bg-white p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <Plug className="h-4 w-4 shrink-0 text-royal" aria-hidden />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-navy-deep">{a.name}</p>
                            <p className="text-xs text-muted-foreground">{a.kind}</p>
                          </div>
                        </div>
                        <Badge className={`border-0 ${st.cls}`}><span className={`mr-1 inline-block h-2 w-2 rounded-full ${st.dot}`} aria-hidden />{st.label}</Badge>
                      </div>
                      {a.url.trim() ? (
                        <p className="mt-2 truncate text-xs">
                          <a href={a.url} target="_blank" rel="noopener noreferrer" className="font-medium text-royal hover:underline">{a.url}</a>
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-amber-700">URL belum diatur di registry.</p>
                      )}
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-3 w-3" aria-hidden /> Terakhir terhubung: {formatTime(a.lastSyncedAt)}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button size="sm" disabled={busy} onClick={() => setConfirm({ kind: "single", appId: a.id, appName: a.name })}>
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}
                          {busy ? "Memeriksa…" : "Periksa koneksi"}
                        </Button>
                        {last && LastIcon && <Badge className={`border-0 ${SYNC_META[last].cls}`}><LastIcon className="mr-1 h-3.5 w-3.5" aria-hidden />{SYNC_META[last].label}</Badge>}
                        {last === "gagal" && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void runCheck(a.id)}>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Coba lagi
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kontrol pemeriksaan massal (nyata, bukan simulasi) */}
          <section aria-label="Pusat kontrol sinkronisasi">
            <Card className="border bg-white p-5">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy-deep"><Activity className="h-5 w-5 text-royal" aria-hidden /> Pusat Kontrol Sinkronisasi Data</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Pemeriksaan manual selalu mencatat hasil ke log di bawah. Sinkronisasi data otomatis antaraplikasi
                (jadwal &amp; penarikan data) **belum aktif** — bagian ini tidak lagi berpura-pura menjalankannya.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button disabled={apps.filter((a) => a.url.trim()).length === 0 || Object.values(busyIds).some(Boolean)} onClick={() => setConfirm({ kind: "all" })}>
                  <RefreshCw className="h-4 w-4" aria-hidden /> Periksa semua aplikasi
                </Button>
                <span className="text-xs text-muted-foreground">Satu per satu, sesuai URL di registry Aplikasi Terhubung.</span>
              </div>
            </Card>
          </section>

          {/* Riwayat log: tabel di layar lebar, kartu ringkas di HP */}
          <section aria-label="Riwayat log sinkronisasi">
            <Card className="border bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-bold text-navy-deep"><History className="h-5 w-5 text-royal" aria-hidden /> Riwayat Log Sinkronisasi</h2>
                <Button size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden /> Muat ulang
                </Button>
              </div>
              {logs.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Belum ada catatan pemeriksaan koneksi. Tekan <strong>Periksa koneksi</strong> pada kartu aplikasi.</div>
              ) : (
                <>
                  <div className="mt-3 hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead className="bg-cream"><tr>
                        <th className="px-3 py-2 text-left">Waktu</th><th className="px-3 py-2 text-left">Sumber</th>
                        <th className="px-3 py-2 text-left">Jenis data</th><th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-left">Pesan</th><th className="px-3 py-2"></th>
                      </tr></thead>
                      <tbody>{logs.map((l) => { const m = SYNC_META[l.status]; const appId = l.appId ?? apps.find((a) => a.name === l.sourceApp)?.id; return (
                        <tr key={l.id} className="border-t">
                          <td className="whitespace-nowrap px-3 py-2">{formatTime(l.time)}</td>
                          <td className="px-3 py-2">{l.sourceApp}</td>
                          <td className="px-3 py-2">{l.dataType}</td>
                          <td className="px-3 py-2"><Badge className={`border-0 ${m.cls}`}>{m.label}</Badge></td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">{l.message ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{l.status === "gagal" && appId && <Button size="sm" variant="outline" disabled={Boolean(busyIds[appId])} onClick={() => void runCheck(appId)}><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Coba lagi</Button>}</td>
                        </tr>); })}</tbody>
                    </table>
                  </div>
                  <ul className="mt-3 divide-y sm:hidden">
                    {logs.map((l) => { const m = SYNC_META[l.status]; const appId = l.appId ?? apps.find((a) => a.name === l.sourceApp)?.id; return (
                      <li key={l.id} className="space-y-1 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground">{formatTime(l.time)}</span>
                          <Badge className={`border-0 ${m.cls}`}>{m.label}</Badge>
                        </div>
                        <p className="text-sm font-semibold text-navy-deep">{l.sourceApp}</p>
                        {l.message && <p className="text-xs leading-relaxed text-muted-foreground">{l.message}</p>}
                        {l.status === "gagal" && appId && (
                          <Button size="sm" variant="outline" className="mt-1" disabled={Boolean(busyIds[appId])} onClick={() => void runCheck(appId)}>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Coba lagi
                          </Button>
                        )}
                      </li>); })}
                  </ul>
                </>
              )}
            </Card>
          </section>
        </>
      )}

      {/* Konfirmasi pemeriksaan koneksi */}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && !confirmBusy && setConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle className="flex items-center gap-2"><TriangleAlert className="h-5 w-5 text-amber-500" aria-hidden /> Konfirmasi pemeriksaan koneksi</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {confirm?.kind === "single"
              ? <>Periksa koneksi ke aplikasi <strong>{confirm.appName}</strong>? Server portal akan menghubungi URL di registry dan mencatat hasilnya ke log.</>
              : <>Periksa koneksi ke <strong>seluruh aplikasi terdaftar yang punya URL</strong>, satu per satu? Setiap hasil dicatat ke log. Ini hanya pemeriksaan konektivitas — data tidak ditarik.</>}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" disabled={confirmBusy} onClick={() => setConfirm(null)}>Batal</Button>
            <Button onClick={() => void confirmRun()} disabled={confirmBusy}>{confirmBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Lanjutkan</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
