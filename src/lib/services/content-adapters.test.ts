import { beforeEach, describe, expect, it, vi } from "vitest";

const from = vi.fn();

vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ from }) }));

const { facilityAdapter } = await import("./content-adapters");

const UUID = "8f14e45f-ceea-467f-a8d3-1b2c3d4e5f60";

function query(result: { data?: unknown; error?: unknown }) {
  const q = {
    select: vi.fn((_columns: string) => q),
    // list() berakhir di order() lalu di-await: kembalikan hasil, bukan builder.
    order: vi.fn(async (_column: string, _opts?: { ascending?: boolean }) => result),
    eq: vi.fn((_column: string, _value: unknown) => q),
    update: vi.fn((_row: Record<string, unknown>) => q),
    insert: vi.fn((_row: Record<string, unknown>) => q),
    delete: vi.fn(() => q),
    maybeSingle: vi.fn(async () => result),
    single: vi.fn(async () => result),
  };
  return q;
}

beforeEach(() => from.mockReset());

describe("facilityAdapter", () => {
  it("list memetakan baris snake_case menjadi Facility camelCase", async () => {
    const q = query({
      data: [{ id: UUID, name: "Perpustakaan", description: "Buku", category: "Akademik", photo_url: "https://x/p.png", capacity: "20", order_idx: 2, status: "published" }],
    });
    from.mockReturnValue(q);
    const items = await facilityAdapter.list();
    expect(from).toHaveBeenCalledWith("facilities");
    expect(items[0]).toMatchObject({ id: UUID, name: "Perpustakaan", photo: "https://x/p.png", capacity: "20", orderIdx: 2, status: "published" });
  });

  it("save item baru meng-insert kolom snake_case tanpa id", async () => {
    const q = query({ data: { id: UUID, name: "UKS", description: "", category: "Kesehatan", photo_url: null, capacity: null, order_idx: 0, status: "draft" } });
    from.mockReturnValue(q);
    const saved = await facilityAdapter.save({ id: "", name: "UKS", description: "", category: "Kesehatan", photo: "" });
    const inserted = q.insert.mock.calls[0][0] as Record<string, unknown>;
    expect(inserted).toMatchObject({ name: "UKS", category: "Kesehatan", photo_url: null, status: "draft" });
    expect(inserted).not.toHaveProperty("id");
    expect(saved.id).toBe(UUID);
  });

  it("save item ber-uuid melakukan update ber-id", async () => {
    const q = query({ data: { id: UUID, name: "UKS", description: "", category: "Kesehatan", photo_url: null, capacity: null, order_idx: 0, status: "published" } });
    from.mockReturnValue(q);
    await facilityAdapter.save({ id: UUID, name: "UKS", description: "", category: "Kesehatan", photo: "", status: "published" });
    expect(q.update).toHaveBeenCalled();
    expect(q.insert).not.toHaveBeenCalled();
    expect(q.eq).toHaveBeenCalledWith("id", UUID);
  });

  it("remove mengabaikan id non-uuid dan menghapus id uuid", async () => {
    const q = query({ data: null });
    from.mockReturnValue(q);
    await facilityAdapter.remove("baru-1");
    expect(q.delete).not.toHaveBeenCalled();
    await facilityAdapter.remove(UUID);
    expect(q.delete).toHaveBeenCalled();
    expect(q.eq).toHaveBeenCalledWith("id", UUID);
  });

  it("setStatus mengubah kolom status", async () => {
    const q = query({ data: null });
    from.mockReturnValue(q);
    await facilityAdapter.setStatus?.(UUID, "archived");
    expect(q.update).toHaveBeenCalledWith({ status: "archived" });
  });

  it("melempar pesan jelas bila Supabase tidak dikonfigurasi", async () => {
    vi.doUnmock("@/lib/supabase/client");
    vi.resetModules();
    const real = await import("./content-adapters");
    await expect(real.facilityAdapter.list()).rejects.toThrow(/Supabase belum dikonfigurasi/);
  });
});
