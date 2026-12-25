import { NextResponse } from "next/server";
import {
  ATTACHMENT_ACCESS_ENTRIES,
  PAGE_ACCESS_ENTRIES,
  applyVisibilityChange,
  getEffectiveVisibility,
  restoreVisibilityChange,
  sanitizePageAccessSettings,
  type PageAccessSettings,
  type PageVisibility,
} from "@/lib/access-registry";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

interface Actor { id: string; label: string }

function buildResponse(settings: PageAccessSettings, simulated = false) {
  return {
    simulated,
    entries: PAGE_ACCESS_ENTRIES.map((entry) => ({ ...entry, effective: getEffectiveVisibility(entry, settings.overrides) })),
    attachments: ATTACHMENT_ACCESS_ENTRIES,
    overrides: settings.overrides,
    history: settings.history,
  };
}

async function getActor(): Promise<{ actor?: Actor; response?: NextResponse }> {
  if (!isSupabaseConfigured()) return { response: NextResponse.json(buildResponse({ overrides: {}, history: [] }, true)) };
  const userSb = await createServerSupabase();
  if (!userSb) return { response: NextResponse.json({ error: "Sesi server tidak tersedia." }, { status: 503 }) };
  const { data: { user } } = await userSb.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 }) };

  const sb = createAdminSupabase();
  if (!sb) return { response: NextResponse.json({ error: "Layanan database belum dikonfigurasi." }, { status: 503 }) };
  const { data: profile } = await sb.from("profiles").select("role,active,name,email").eq("id", user.id).maybeSingle();
  const prof = (profile ?? null) as { role?: string; active?: boolean; name?: string; email?: string } | null;
  let isSuper = prof?.role === "administrator";
  if (!isSuper) {
    const { data: rels } = await sb.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
    const ids = ((rels ?? []) as Row[]).map((r) => str(r.category_id)).filter(Boolean);
    if (ids.length) {
      const { data: cats } = await sb.from("access_categories").select("legacy_role,active").in("id", ids);
      isSuper = ((cats ?? []) as Row[]).some((c) => c.active !== false && str(c.legacy_role) === "administrator");
    }
  }
  if (!isSuper || prof?.active === false) {
    return { response: NextResponse.json({ error: "Pengaturan visibilitas halaman khusus Super Administrator." }, { status: 403 }) };
  }
  return { actor: { id: user.id, label: prof?.name || prof?.email || user.email || user.id } };
}

async function loadSettings(): Promise<{ id: string | null; data: Record<string, unknown>; settings: PageAccessSettings } | { response: NextResponse }> {
  const sb = createAdminSupabase();
  if (!sb) return { response: NextResponse.json({ error: "Layanan database belum dikonfigurasi." }, { status: 503 }) };
  const { data, error } = await sb.from("site_settings").select("id,data").limit(1);
  if (error) return { response: NextResponse.json({ error: `Pengaturan situs belum dapat dibaca: ${error.message}` }, { status: 503 }) };
  const row = ((data ?? [])[0] ?? null) as { id?: unknown; data?: unknown } | null;
  const settingsData = row?.data && typeof row.data === "object" ? (row.data as Record<string, unknown>) : {};
  return {
    id: row?.id ? String(row.id) : null,
    data: settingsData,
    settings: sanitizePageAccessSettings({ overrides: settingsData.pageAccessOverrides, history: settingsData.pageAccessHistory }),
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json(buildResponse({ overrides: {}, history: [] }, true));
  const actorResult = await getActor();
  if (actorResult.response) return actorResult.response;
  const loaded = await loadSettings();
  if ("response" in loaded) return loaded.response;
  return NextResponse.json(buildResponse(loaded.settings));
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Mode simulasi: perubahan visibilitas tidak disimpan." }, { status: 503 });
  }
  const actorResult = await getActor();
  if (actorResult.response) return actorResult.response;
  const actor = actorResult.actor!;
  const loaded = await loadSettings();
  if ("response" in loaded) return loaded.response;

  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 }); }
  if (body.confirm !== true) return NextResponse.json({ error: "Konfirmasi perubahan wajib dikirim (confirm: true)." }, { status: 400 });

  const action = str(body.action || "change");
  let next: PageAccessSettings;
  try {
    if (action === "change") {
      const routeId = str(body.routeId);
      const entry = PAGE_ACCESS_ENTRIES.find((e) => e.id === routeId);
      if (!entry) return NextResponse.json({ error: "Halaman tidak ditemukan pada registry akses." }, { status: 404 });
      const visibility = body.visibility;
      if (visibility !== "public" && visibility !== "private") {
        return NextResponse.json({ error: "Visibility harus public atau private." }, { status: 400 });
      }
      next = applyVisibilityChange(loaded.settings, entry, visibility as PageVisibility, { actorLabel: "Super Administrator" }, new Date().toISOString(), crypto.randomUUID());
    } else if (action === "restore") {
      next = restoreVisibilityChange(loaded.settings, str(body.historyId), { actorLabel: "Super Administrator" }, new Date().toISOString(), crypto.randomUUID());
    } else {
      return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Perubahan ditolak." }, { status: 400 });
  }

  const sb = createAdminSupabase()!;
  const nextData = { ...loaded.data, pageAccessOverrides: next.overrides, pageAccessHistory: next.history };
  const saved = loaded.id
    ? await sb.from("site_settings").update({ data: nextData }).eq("id", loaded.id)
    : await sb.from("site_settings").insert({ data: nextData });
  if (saved.error) return NextResponse.json({ error: `Perubahan gagal disimpan: ${saved.error.message}` }, { status: 500 });

  const latest = next.history[0];
  if (latest) {
    await sb.from("audit_logs").insert({
      actor_id: actor.id,
      action: action === "restore" ? "page_access.rollback" : "page_access.change",
      entity: "page_access",
      entity_id: latest.routeId,
      meta: { before: latest.before, after: latest.after, historyId: latest.id, restoredFromId: latest.restoredFromId ?? null },
    }).then(() => {}, () => {});
  }
  return NextResponse.json(buildResponse(next));
}
