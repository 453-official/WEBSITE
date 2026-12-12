import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadAllSsoApps, appClientId } from "@/lib/sso-app";

/**
 * Pusat Sinkronisasi (Super Administrator): registry aplikasi dari
 * connected_apps + catatan pemeriksaan koneksi di sync_logs.
 *
 * Jujur soal kemampuan: endpoint ini hanya MEMERIKSA konektivitas server
 * aplikasi (fetch URL dari registry) lalu mencatat hasilnya — penarikan
 * data antaraplikasi belum aktif dan tidak disimulasikan seolah berhasil.
 */

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

async function requireSuperAdmin() {
  const userSb = await createServerSupabase();
  if (!userSb) return { error: NextResponse.json({ error: "Sesi tidak tersedia." }, { status: 503 }) };
  const { data: { user } } = await userSb.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 }) };

  const sb = createAdminSupabase();
  if (!sb) return { error: NextResponse.json({ error: "Layanan database belum dikonfigurasi." }, { status: 503 }) };

  const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  let isSuper = (profile as { role?: string } | null)?.role === "administrator";
  if (!isSuper) {
    const { data: rels } = await sb.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
    const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
    if (ids.length > 0) {
      const { data: cats } = await sb.from("access_categories").select("legacy_role,active").in("id", ids);
      isSuper = ((cats ?? []) as { legacy_role?: string; active?: boolean }[]).some(
        (c) => c.active !== false && String(c.legacy_role ?? "") === "administrator"
      );
    }
  }
  if (!isSuper || (profile as { active?: boolean } | null)?.active === false) {
    return { error: NextResponse.json({ error: "Pusat sinkronisasi khusus Super Administrator." }, { status: 403 }) };
  }
  return { sb };
}

function mapLog(row: Row) {
  return {
    id: str(row.id),
    time: str(row.time),
    sourceApp: str(row.source_app),
    appId: null as string | null,
    dataType: str(row.data_type) || "konektivitas",
    status: str(row.status) === "berhasil" ? "berhasil" : "gagal",
    successCount: Number(row.success_count ?? 0),
    failedCount: Number(row.failed_count ?? 0),
    message: str(row.message) || null,
  };
}

export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;
  const sb = auth.sb;

  const apps = (await loadAllSsoApps()).map((a) => ({
    id: a.id,
    client_id: appClientId(a),
    name: a.name ?? "Aplikasi",
    kind: a.kind ?? "web",
    status: a.status ?? "segera",
    url: a.config?.url ?? "",
    lastSyncedAt: (a as { last_synced_at?: string | null }).last_synced_at ?? null,
  }));

  const { data: logRows } = await sb
    .from("sync_logs")
    .select("*")
    .order("time", { ascending: false })
    .limit(50);

  return NextResponse.json({ apps, logs: ((logRows ?? []) as Row[]).map(mapLog) });
}

export async function POST(req: Request) {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;
  const sb = auth.sb;

  let body: { appId?: string };
  try {
    body = (await req.json()) as { appId?: string };
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const appId = String(body.appId ?? "").trim();
  if (!appId) return NextResponse.json({ error: "appId wajib diisi." }, { status: 400 });

  const app = (await loadAllSsoApps()).find((a) => a.id === appId || appClientId(a) === appId);
  if (!app) return NextResponse.json({ error: "Aplikasi tidak ditemukan di registry." }, { status: 404 });

  const appName = app.name ?? app.id;
  const targetUrl = String(app.config?.url ?? "").trim();

  let reachable = false;
  let message: string;
  if (!targetUrl) {
    message = "URL aplikasi belum diatur di registry (Admin → Aplikasi Terhubung).";
  } else {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(targetUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "smp453-sync-check/1.0" },
      });
      try {
        await res.body?.cancel();
      } catch {
        /* abaikan */
      }
      reachable = res.status >= 200 && res.status < 400;
      message = reachable
        ? `Koneksi OK (HTTP ${res.status}) — penarikan data belum aktif.`
        : `Server aplikasi membalas HTTP ${res.status}.`;
    } catch (err) {
      const name = err instanceof Error ? err.name : "error";
      message = name === "AbortError" ? "Tidak terjangkau (timeout 8 detik)." : "Tidak terjangkau dari server portal.";
    } finally {
      clearTimeout(timer);
    }
  }

  const status = reachable ? "berhasil" : "gagal";
  const { data: inserted, error: insertError } = await sb
    .from("sync_logs")
    .insert({
      source_app: appName,
      data_type: "konektivitas",
      status,
      success_count: 0,
      failed_count: reachable ? 0 : 1,
      message,
    })
    .select("*")
    .single();

  if (reachable) {
    await sb.from("connected_apps").update({ last_synced_at: new Date().toISOString() }).eq("id", app.id);
  }

  const log = inserted
    ? { ...mapLog(inserted as Row), appId: app.id }
    : {
        id: `log-${Date.now()}`,
        time: new Date().toISOString(),
        sourceApp: appName,
        appId: app.id,
        dataType: "konektivitas",
        status,
        successCount: 0,
        failedCount: reachable ? 0 : 1,
        message: insertError ? `${message} (catatan gagal disimpan)` : message,
      };

  return NextResponse.json({ log, appId: app.id, reachable });
}
