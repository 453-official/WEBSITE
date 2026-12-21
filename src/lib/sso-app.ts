import { createAdminSupabase } from "@/lib/supabase/admin";

/** Baris aplikasi terhubung (connected_apps) untuk Portal SSO. */
export interface SsoAppConfig {
  client_id?: string;
  url?: string;
  description?: string;
  redirect_uris?: string[];
  /** Kode/legacy kategori yang diizinkan SSO ke aplikasi ini. Kosong = khusus staf. */
  allowed_categories?: string[];
}

export type SsoAppRow = { id: string; name: string | null; kind: string | null; status: string | null; config: SsoAppConfig | null; last_synced_at?: string | null };

export function appClientId(app: SsoAppRow): string {
  return String(app.config?.client_id ?? app.id);
}

export function appRedirectUris(app: SsoAppRow): string[] {
  const fromConfig = Array.isArray(app.config?.redirect_uris) ? app.config!.redirect_uris! : [];
  const url = app.config?.url ? [String(app.config.url)] : [];
  return [...new Set([...fromConfig, ...url].map((u) => String(u).trim()).filter(Boolean))];
}

export async function loadSsoApp(clientId: string): Promise<SsoAppRow | null> {
  const sb = createAdminSupabase();
  if (!sb) return null;
  const { data } = await sb.from("connected_apps").select("id,name,kind,status,config,last_synced_at");
  for (const row of ((data ?? []) as unknown as SsoAppRow[])) {
    if (appClientId(row) === clientId || row.id === clientId) return row;
  }
  return null;
}

/**
 * Sakelar Login SSO (site_settings.data.ssoEnabled).
 * Default AKTIF bila belum pernah diatur administrator.
 */
export async function isSsoEnabled(): Promise<boolean> {
  const sb = createAdminSupabase();
  if (!sb) return true;
  try {
    const { data } = await sb.from("site_settings").select("data").limit(1);
    const row = ((data ?? [])[0] ?? null) as { data?: Record<string, unknown> } | null;
    return row?.data?.ssoEnabled !== false;
  } catch {
    return true;
  }
}

/**
 * Aplikasi untuk pintasan cepat dashboard: SiKANDA 45-3 bila terdaftar
 * (dikenali dari nama/URL, termasuk nama lama E-PRESENSI), selain itu
 * aplikasi pertama yang ada. Tidak bergantung pada Client ID tertentu
 * karena Client ID dibuat ulang setiap aplikasi didaftarkan.
 */
export async function loadQuickSsoApp(): Promise<SsoAppRow | null> {
  const rows = await loadAllSsoApps();
  const isSikanda = (r: SsoAppRow) => {
    const hay = `${r.name ?? ""} ${JSON.stringify(r.config ?? {})}`;
    return /sikanda|e-?presensi/i.test(hay);
  };
  return rows.find(isSikanda) ?? rows[0] ?? null;
}

export async function loadAllSsoApps(): Promise<SsoAppRow[]> {
  const sb = createAdminSupabase();
  if (!sb) return [];
  const { data } = await sb.from("connected_apps").select("id,name,kind,status,config,last_synced_at").order("name", { ascending: true });
  return ((data ?? []) as unknown as SsoAppRow[]);
}
