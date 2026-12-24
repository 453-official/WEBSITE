import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => {
  const existing = new Map<string, string>();
  const upserts: Record<string, unknown>[] = [];
  function builder() {
    const state = { inValues: [] as string[] };
    const b: Record<string, unknown> = {
      select: () => b,
      in: (_col: string, values: string[]) => { state.inValues = values; return b; },
      upsert: (rows: Record<string, unknown>[]) => { upserts.push(...rows); return Promise.resolve({ error: null }); },
      delete: () => b,
      eq: () => b,
      lte: () => b,
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve({
          data: state.inValues.filter((k) => existing.has(k)).map((k) => ({ sync_key: k, source_updated_at: existing.get(k) })),
          error: null,
        }).then(resolve, reject),
    };
    return b;
  }
  return { existing, upserts, client: { from: () => builder() } };
});

vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => hoisted.client }));

import { POST } from "./route";

const SECRET = "rahasia-route-uji";
const URL_TARGET = "http://localhost/api/portal/sync-siswa";

function req(secret: string | null, body: unknown): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) headers["x-sync-secret"] = secret;
  return new Request(URL_TARGET, { method: "POST", headers, body: JSON.stringify(body) });
}

const payload = {
  version: 1,
  source: "SiKANDA-45-3",
  generatedAt: "2026-12-23T00:00:00.000Z",
  students: [{
    sourceId: "s-route-1", nisn: "001", nis: "201", fullName: "Siswa Route",
    className: "9A", status: "aktif", graduationYear: null,
    mutations: [], achievements: [], updatedAt: "2026-06-30T00:00:00Z",
    nik: "NIK-ROUTE-RAHASIA", email: "rahasia@contoh.id",
  }],
};

beforeEach(() => {
  hoisted.existing.clear();
  hoisted.upserts.length = 0;
  process.env.SYNC_SECRET = SECRET;
});

describe("POST /api/portal/sync-siswa", () => {
  it("secret salah atau hilang ditolak 401 dan tidak menulis apa pun", async () => {
    const wrong = await POST(req("salah-total", payload));
    expect(wrong.status).toBe(401);
    const missing = await POST(req(null, payload));
    expect(missing.status).toBe(401);
    expect(hoisted.upserts).toEqual([]);
  });

  it("SYNC_SECRET belum diatur di server: gagal tertutup 503", async () => {
    delete process.env.SYNC_SECRET;
    const res = await POST(req(SECRET, payload));
    expect(res.status).toBe(503);
    expect(hoisted.upserts).toEqual([]);
  });

  it("secret benar: 200, hanya kolom v1 tertulis, pengiriman ulang idempoten", async () => {
    const first = await POST(req(SECRET, payload));
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { upserted: number; received: number };
    expect(firstBody).toMatchObject({ received: 1, upserted: 1 });
    expect(hoisted.upserts).toHaveLength(1);
    expect(JSON.stringify(hoisted.upserts)).not.toContain("NIK-ROUTE-RAHASIA");
    expect(JSON.stringify(hoisted.upserts)).not.toContain("rahasia@contoh.id");
    for (const r of hoisted.upserts) hoisted.existing.set(String(r.sync_key), String(r.source_updated_at));
    hoisted.upserts.length = 0;

    const second = await POST(req(SECRET, payload));
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { upserted: number; unchanged: number };
    expect(secondBody).toMatchObject({ upserted: 0, unchanged: 1 });
    expect(hoisted.upserts).toEqual([]);
  });
});
