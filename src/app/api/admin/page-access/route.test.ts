import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => {
  const state = {
    user: null as { id: string; email: string } | null,
    profile: null as { role: string; active: boolean; name: string; email: string } | null,
    settingsRow: { id: "11111111-1111-1111-1111-111111111111", data: {} as Record<string, unknown> } as { id: string; data: Record<string, unknown> } | null,
    saved: [] as Record<string, unknown>[],
  };

  function builder(table: string) {
    const b: Record<string, unknown> = {
      select: () => b,
      eq: () => b,
      is: () => b,
      in: () => b,
      limit: () => b,
      maybeSingle: () => b,
      single: () => b,
      update: (payload: Record<string, unknown>) => { state.saved.push(payload); return b; },
      insert: (payload: Record<string, unknown>) => { if (table === "site_settings") state.saved.push(payload); return b; },
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => {
        const result = table === "profiles"
          ? { data: state.profile, error: null }
          : table === "site_settings"
            ? { data: state.settingsRow ? [state.settingsRow] : [], error: null }
            : table === "user_categories"
              ? { data: [], error: null }
              : { data: null, error: null };
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return b;
  }

  return { state, client: { from: (table: string) => builder(table) } };
});

vi.mock("@/lib/supabase/env", () => ({ isSupabaseConfigured: () => true }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ auth: { getUser: async () => ({ data: { user: hoisted.state.user } }) } }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => hoisted.client }));

import { GET, POST } from "./route";

const URL_TARGET = "http://localhost/api/admin/page-access";
function req(body: unknown): Request {
  return new Request(URL_TARGET, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

beforeEach(() => {
  hoisted.state.user = { id: "admin-1", email: "admin@contoh.id" };
  hoisted.state.profile = { role: "administrator", active: true, name: "Super Admin", email: "admin@contoh.id" };
  hoisted.state.settingsRow = { id: "11111111-1111-1111-1111-111111111111", data: {} };
  hoisted.state.saved.length = 0;
});

describe("GET /api/admin/page-access", () => {
  it("tanpa login ditolak 401", async () => {
    hoisted.state.user = null;
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("bukan Super Administrator ditolak 403", async () => {
    hoisted.state.profile = { role: "guru", active: true, name: "Guru", email: "guru@contoh.id" };
    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("Super Administrator menerima registry dan status efektif", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json() as { entries: { id: string; effective: string }[] };
    expect(body.entries.find((e) => e.id === "publik-profil")?.effective).toBe("public");
    expect(body.entries.find((e) => e.id === "privat-admin")?.effective).toBe("private");
  });
});

describe("POST /api/admin/page-access", () => {
  it("perubahan tanpa confirm ditolak dan tidak menyimpan", async () => {
    const res = await POST(req({ action: "change", routeId: "publik-profil", visibility: "private" }));
    expect(res.status).toBe(400);
    expect(hoisted.state.saved).toEqual([]);
  });

  it("Super Administrator dapat menjadikan satu halaman publik privat dengan confirm", async () => {
    const res = await POST(req({ action: "change", routeId: "publik-profil", visibility: "private", confirm: true }));
    expect(res.status).toBe(200);
    const body = await res.json() as { overrides: Record<string, string>; history: { routeId: string; after: string }[] };
    expect(body.overrides["publik-profil"]).toBe("private");
    expect(body.history[0]).toMatchObject({ routeId: "publik-profil", after: "private" });
    expect(hoisted.state.saved).toHaveLength(1);
  });

  it("halaman privat tidak dapat dipublikasikan dari panel", async () => {
    const res = await POST(req({ action: "change", routeId: "privat-admin", visibility: "public", confirm: true }));
    expect(res.status).toBe(400);
    expect(hoisted.state.saved).toEqual([]);
  });
});
