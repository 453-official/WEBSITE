import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  applyPortalSync,
  dedupePortalStudents,
  isSyncSecretValid,
  parsePortalStudent,
  pickPortalStudentsToUpsert,
  type PortalStudentRow,
} from "./sync-siswa";

const SECRET = "rahasia-uji-jangan-pernah-ke-log";

function student(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    sourceId: "uuid-siswa-1",
    nisn: "0012345678",
    nis: "2019001",
    fullName: "Ahmad Fauzi",
    className: "9A",
    status: "aktif",
    graduationYear: null,
    mutations: [{ kind: "lulus", effectiveDate: "2026-06-30", note: "" }],
    achievements: [{ title: "Juara 1", level: "kabupaten", issuer: "Dinas", achievedOn: "2025-05-01" }],
    updatedAt: "2026-06-30T00:00:00Z",
    ...overrides,
  };
}

describe("isSyncSecretValid", () => {
  it("menerima secret yang sama persis", () => {
    expect(isSyncSecretValid(SECRET, SECRET)).toBe(true);
  });

  it("menolak secret salah, kosong, dan panjang berbeda", () => {
    expect(isSyncSecretValid("salah", SECRET)).toBe(false);
    expect(isSyncSecretValid("", SECRET)).toBe(false);
    expect(isSyncSecretValid(null, SECRET)).toBe(false);
    expect(isSyncSecretValid(undefined, SECRET)).toBe(false);
    expect(isSyncSecretValid(`${SECRET}x`, SECRET)).toBe(false);
    expect(isSyncSecretValid(SECRET.slice(0, -1), SECRET)).toBe(false);
  });

  it("gagal tertutup bila secret server kosong/tidak diatur", () => {
    expect(isSyncSecretValid("", "")).toBe(false);
    expect(isSyncSecretValid(SECRET, "")).toBe(false);
    expect(isSyncSecretValid(SECRET, undefined)).toBe(false);
  });
});

describe("parsePortalStudent", () => {
  it("menyimpan HANYA kolom payload v1 dan membuang semua field pribadi lain", () => {
    const result = parsePortalStudent(student({
      nik: "3201010101010001-NIK-RAHASIA",
      noKK: "3201010101010002-KK-RAHASIA",
      address: "Jl. Rahasia No. 1 RT 01",
      phone: "081200000000",
      email: "rahasia@contoh.id",
      parentName: "Orang Tua Rahasia",
      grades: { matematika: 99 },
      attendance: { hadir: 100 },
      healthNote: "catatan kesehatan rahasia",
      mutations: [{ kind: "lulus", effectiveDate: "2026-06-30", note: "", doctorNote: "field-privat-di-dalam-mutasi" }],
      achievements: [{ title: "Juara 1", level: "kabupaten", issuer: "Dinas", achievedOn: "2025-05-01", certificateFile: "berkas-privat.pdf" }],
    }));
    expect("row" in result).toBe(true);
    if (!("row" in result)) return;
    expect(Object.keys(result.row).sort()).toEqual([
      "achievements", "class_name", "full_name", "graduation_year", "mutations",
      "nis", "nisn", "source_id", "source_updated_at", "status", "sync_key",
    ]);
    const serialized = JSON.stringify(result.row);
    for (const leak of ["NIK-RAHASIA", "KK-RAHASIA", "Jl. Rahasia", "081200000000", "rahasia@contoh.id", "Orang Tua Rahasia", "catatan kesehatan rahasia", "field-privat-di-dalam-mutasi", "berkas-privat.pdf"]) {
      expect(serialized).not.toContain(leak);
    }
    expect(result.row.sync_key).toBe("uuid-siswa-1");
    expect(result.row.mutations).toEqual([{ kind: "lulus", effectiveDate: "2026-06-30", note: "" }]);
    expect(result.row.achievements).toEqual([{ title: "Juara 1", level: "kabupaten", issuer: "Dinas", achievedOn: "2025-05-01" }]);
  });

  it("fallback NISN bila sourceId kosong", () => {
    const result = parsePortalStudent(student({ sourceId: "", nisn: "0098765432" }));
    expect("row" in result).toBe(true);
    if (!("row" in result)) return;
    expect(result.row.sync_key).toBe("nisn:0098765432");
    expect(result.row.source_id).toBeNull();
  });

  it("menolak entri tanpa sourceId dan nisn, nama kosong, status asing, updatedAt rusak", () => {
    expect(parsePortalStudent(student({ sourceId: "", nisn: "" }))).toEqual({ error: expect.stringContaining("sourceId") });
    expect(parsePortalStudent(student({ fullName: "  " }))).toEqual({ error: expect.stringContaining("fullName") });
    expect(parsePortalStudent(student({ status: "hilang" }))).toEqual({ error: expect.stringContaining("status") });
    expect(parsePortalStudent(student({ updatedAt: "bukan-tanggal" }))).toEqual({ error: expect.stringContaining("updatedAt") });
    expect(parsePortalStudent(student({ updatedAt: undefined }))).toEqual({ error: expect.stringContaining("updatedAt") });
    expect(parsePortalStudent("bukan-objek")).toEqual({ error: expect.stringContaining("bukan objek") });
    expect(parsePortalStudent(student({ mutations: "bukan-array" }))).toEqual({ error: expect.stringContaining("mutations") });
  });

  it("status case-insensitive dan graduationYear angka dinormalisasi", () => {
    const result = parsePortalStudent(student({ status: "Alumni", graduationYear: 2026 }));
    expect("row" in result).toBe(true);
    if (!("row" in result)) return;
    expect(result.row.status).toBe("alumni");
    expect(result.row.graduation_year).toBe("2026");
    expect(result.row.source_updated_at).toBe("2026-06-30T00:00:00.000Z");
  });
});

describe("dedupe + pickNewer (idempotensi dan versi terakhir menang)", () => {
  const row = (key: string, updatedAt: string, name = "Ahmad Fauzi"): PortalStudentRow => ({
    sync_key: key, source_id: key, nisn: null, nis: null, full_name: name,
    class_name: "9A", status: "aktif", graduation_year: null,
    mutations: [], achievements: [], source_updated_at: updatedAt,
  });

  it("duplikat dalam satu payload: yang updatedAt-nya terbaru menang", () => {
    const deduped = dedupePortalStudents([
      row("k1", "2026-01-01T00:00:00.000Z", "Versi Lama"),
      row("k1", "2026-06-01T00:00:00.000Z", "Versi Baru"),
      row("k2", "2026-01-01T00:00:00.000Z"),
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped.find((r) => r.sync_key === "k1")?.full_name).toBe("Versi Baru");
  });

  it("payload sama dikirim ulang: tidak ada yang ditulis lagi", () => {
    const incoming = [row("k1", "2026-06-30T00:00:00.000Z"), row("k2", "2026-06-30T00:00:00.000Z")];
    const first = pickPortalStudentsToUpsert(incoming, new Map());
    expect(first.toUpsert).toHaveLength(2);
    const existing = new Map(first.toUpsert.map((r) => [r.sync_key, r.source_updated_at]));
    const second = pickPortalStudentsToUpsert(incoming, existing);
    expect(second.toUpsert).toEqual([]);
    expect(second.unchangedCount).toBe(2);
  });

  it("versi lebih lama tidak menimpa versi lebih baru yang sudah tersimpan", () => {
    const existing = new Map([["k1", "2026-06-30T00:00:00.000Z"]]);
    const stale = pickPortalStudentsToUpsert([row("k1", "2026-01-01T00:00:00.000Z")], existing);
    expect(stale.toUpsert).toEqual([]);
    const newer = pickPortalStudentsToUpsert([row("k1", "2026-07-01T00:00:00.000Z")], existing);
    expect(newer.toUpsert).toHaveLength(1);
  });
});

/** Klien Supabase palsu minimal untuk jalur tulis applyPortalSync. */
function makeFakeDb(existing: Map<string, string>) {
  const upserts: Record<string, unknown>[][] = [];
  const deletes: { key: string; lte: string }[] = [];
  const client = {
    from: () => {
      const state = { inValues: [] as string[], eqValue: "" };
      const builder: Record<string, unknown> = {
        select: () => builder,
        in: (_col: string, values: string[]) => { state.inValues = values; return builder; },
        upsert: (rows: Record<string, unknown>[]) => { upserts.push(rows); return Promise.resolve({ error: null }); },
        delete: () => builder,
        eq: (_col: string, value: string) => { state.eqValue = value; return builder; },
        lte: (_col: string, value: string) => { deletes.push({ key: state.eqValue, lte: value }); return builder; },
        then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
          Promise.resolve({
            data: state.inValues.filter((k) => existing.has(k)).map((k) => ({ sync_key: k, source_updated_at: existing.get(k) })),
            error: null,
          }).then(resolve, reject),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
  return { client, upserts, deletes };
}

describe("applyPortalSync", () => {
  const payload = (students: unknown[]) => ({ version: 1, source: "SiKANDA-45-3", generatedAt: "2026-12-23T00:00:00.000Z", students });

  it("menulis 3 siswa baru, lalu pengiriman ulang payload yang sama = 0 tertulis (idempoten)", async () => {
    const existing = new Map<string, string>();
    const body = payload([
      student({ sourceId: "s1", fullName: "Siswa Satu", nik: "NIK-TIDAK-BOLEH-TERSIMPAN" }),
      student({ sourceId: "s2", nisn: "002", fullName: "Siswa Dua", updatedAt: "2026-06-30T00:00:00Z" }),
      student({ sourceId: "", nisn: "003", fullName: "Siswa Tiga" }),
    ]);

    const fake1 = makeFakeDb(existing);
    const first = await applyPortalSync(fake1.client, body);
    expect(first.status).toBe(200);
    expect(first.payload).toMatchObject({ ok: true, received: 3, accepted: 3, upserted: 3, unchanged: 0, rejected: [] });
    const written = fake1.upserts.flat();
    expect(written).toHaveLength(3);
    expect(JSON.stringify(written)).not.toContain("NIK-TIDAK-BOLEH-TERSIMPAN");
    expect(written.map((r) => r.sync_key).sort()).toEqual(["nisn:003", "s1", "s2"]);
    for (const r of written) existing.set(String(r.sync_key), String(r.source_updated_at));

    const fake2 = makeFakeDb(existing);
    const second = await applyPortalSync(fake2.client, body);
    expect(second.status).toBe(200);
    expect(second.payload).toMatchObject({ upserted: 0, unchanged: 3 });
    expect(fake2.upserts).toEqual([]);
  });

  it("entri privat/rusak ditolak per-entri dengan index; entri valid tetap tersimpan", async () => {
    const fake = makeFakeDb(new Map());
    const result = await applyPortalSync(fake.client, payload([
      student({ sourceId: "ok-1" }),
      student({ sourceId: "", nisn: "", fullName: "Tanpa Kunci" }),
      student({ sourceId: "ok-2", status: "tidak-dikenal" }),
      student({ sourceId: "ok-3" }),
    ]));
    expect(result.status).toBe(200);
    expect(result.payload).toMatchObject({ received: 4, accepted: 2, upserted: 2 });
    const rejected = result.payload.rejected as { index: number }[];
    expect(rejected.map((r) => r.index)).toEqual([1, 2]);
  });

  it("menolak envelope yang salah dan gagal tertutup tanpa database", async () => {
    const fake = makeFakeDb(new Map());
    expect((await applyPortalSync(fake.client, { version: 2, students: [] })).status).toBe(400);
    expect((await applyPortalSync(fake.client, { version: 1 })).status).toBe(400);
    expect((await applyPortalSync(fake.client, "s*mpsampah")).status).toBe(400);
    expect((await applyPortalSync(null, payload([student()]))).status).toBe(503);
  });

  it("transisi fallback NISN -> sourceId membersihkan baris kunci lama", async () => {
    const fake = makeFakeDb(new Map());
    const result = await applyPortalSync(fake.client, payload([student({ sourceId: "s9", nisn: "009" })]));
    expect(result.status).toBe(200);
    expect(fake.deletes).toEqual([{ key: "nisn:009", lte: "2026-06-30T00:00:00.000Z" }]);
  });
});
