import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NAV_ITEMS } from "@/lib/site";
import {
  ATTACHMENT_ACCESS_ENTRIES,
  PAGE_ACCESS_ENTRIES,
  applyVisibilityChange,
  findPageAccessEntry,
  getDefaultVisibility,
  normalizePathname,
  resolveEffectiveVisibility,
  restoreVisibilityChange,
  sanitizePageAccessSettings,
  validateVisibilityChange,
} from "./access-registry";

describe("klasifikasi halaman publik", () => {
  it("halaman profil/akademik/program/publikasi/PPDB yang diminta bersifat publik", () => {
    const expected = [
      "/profil", "/profil/sejarah", "/profil/identitas", "/profil/visi-misi", "/profil/tujuan-pendidikan",
      "/profil/sambutan-kepala-sekolah", "/profil/struktur-organisasi", "/profil/guru", "/profil/fasilitas",
      "/akademik", "/akademik/kurikulum", "/akademik/kosp", "/akademik/kalender-akademik", "/akademik/ujian",
      "/akademik/kegiatan-akademik", "/program", "/program/intrakurikuler", "/program/kokurikuler",
      "/program/ekstrakurikuler", "/program/keagamaan", "/program/pembinaan-karakter", "/program/kegiatan-sosial",
      "/program/kesehatan-sekolah", "/berita", "/berita/detail-contoh", "/pengumuman", "/prestasi",
      "/galeri", "/galeri/album-contoh", "/ppdb", "/kontak", "/login",
    ];
    for (const path of expected) expect(getDefaultVisibility(path), path).toBe("public");
  });

  it("seluruh item navigasi utama dan submenu bersifat publik", () => {
    const stack = [...NAV_ITEMS];
    while (stack.length) {
      const item = stack.pop()!;
      expect(getDefaultVisibility(item.href), item.href).toBe("public");
      if (item.children) stack.push(...item.children);
    }
  });

  it("pola dinamis hanya cocok satu segmen", () => {
    expect(findPageAccessEntry("/berita/[slug]".replace("[slug]", "judul-uji"))?.id).toBe("publik-berita-detail");
    expect(getDefaultVisibility("/berita/uji/extra")).toBeUndefined();
  });
});

describe("klasifikasi halaman privat & pintu masuk", () => {
  it("dashboard, data individual, dan admin bersifat privat", () => {
    const expected = [
      "/admin", "/admin/pengguna", "/admin/pengaturan", "/admin/aplikasi-terhubung", "/admin/akses-halaman",
      "/akun", "/pilih-kategori", "/siswa/dashboard", "/siswa/nilai", "/siswa/kehadiran",
      "/guru/dashboard", "/guru/materi", "/guru/nilai", "/wali-kelas/rapor", "/kepala-sekolah/dashboard",
    ];
    for (const path of expected) expect(getDefaultVisibility(path), path).toBe("private");
  });

  it("login tidak tertelan prefix privat induknya", () => {
    expect(findPageAccessEntry("/admin/login")?.id).toBe("auth-admin-login");
    expect(findPageAccessEntry("/admin/login/lupa-sandi")?.id).toBe("auth-admin-lupa");
    expect(findPageAccessEntry("/guru/login")?.id).toBe("auth-guru-login");
    expect(findPageAccessEntry("/wali-kelas/login/lupa-password")?.id).toBe("auth-wali-lupa");
    expect(getDefaultVisibility("/login")).toBe("public");
    expect(getDefaultVisibility("/register")).toBe("public");
    expect(getDefaultVisibility("/daftar-ulang")).toBe("public");
  });

  it("formulir daftar ulang publik, tetapi hasil admin di bawah prefix admin privat", () => {
    expect(getDefaultVisibility("/daftar-ulang")).toBe("public");
    expect(getDefaultVisibility("/admin/daftar-ulang")).toBe("private");
    expect(getDefaultVisibility("/admin/pendaftar")).toBe("private");
  });
});

describe("inventaris rute file-based lengkap", () => {
  it("setiap page.tsx terpetakan ke registry", () => {
    const appDir = join(process.cwd(), "src/app");
    const pages: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, name.name);
        if (name.isDirectory()) walk(full);
        else if (name.name === "page.tsx") {
          const route = full.slice(appDir.length).replace(/\/page\.tsx$/, "") || "/";
          pages.push(route.replace(/\[[^\]]+\]/g, "contoh"));
        }
      }
    };
    walk(appDir);
    expect(pages.length).toBeGreaterThan(100);
    const unclassified = pages.filter((p) => !findPageAccessEntry(p));
    expect(unclassified).toEqual([]);
  });
});

describe("override Super Administrator", () => {
  const profil = PAGE_ACCESS_ENTRIES.find((e) => e.id === "publik-profil")!;
  const admin = PAGE_ACCESS_ENTRIES.find((e) => e.id === "privat-admin")!;
  const login = PAGE_ACCESS_ENTRIES.find((e) => e.id === "auth-login")!;

  it("halaman publik dapat dijadikan privat satu per satu", () => {
    expect(validateVisibilityChange(profil, "private")).toBeNull();
    const settings = applyVisibilityChange({ overrides: {}, history: [] }, profil, "private", { actorId: "admin-1" }, "2026-12-25T00:00:00.000Z", "h1");
    expect(resolveEffectiveVisibility("/profil", settings.overrides)).toBe("private");
    expect(resolveEffectiveVisibility("/profil/sejarah", settings.overrides)).toBe("public");
    expect(settings.history[0]).toMatchObject({ routeId: "publik-profil", before: "public", after: "private", source: "manual" });
  });

  it("mengembalikan ke default menghapus override dan tercatat", () => {
    const first = applyVisibilityChange({ overrides: {}, history: [] }, profil, "private", {}, "2026-12-25T00:00:00.000Z", "h1");
    const second = applyVisibilityChange(first, profil, "public", {}, "2026-12-25T01:00:00.000Z", "h2");
    expect(second.overrides).toEqual({});
    expect(second.history.map((h) => h.id)).toEqual(["h2", "h1"]);
  });

  it("rollback memulihkan status sebelumnya dan tercatat sebagai rollback", () => {
    const first = applyVisibilityChange({ overrides: {}, history: [] }, profil, "private", {}, "2026-12-25T00:00:00.000Z", "h1");
    const rolled = restoreVisibilityChange(first, "h1", {}, "2026-12-25T02:00:00.000Z", "h2");
    expect(rolled.overrides).toEqual({});
    expect(rolled.history[0]).toMatchObject({ id: "h2", source: "rollback", restoredFromId: "h1", before: "private", after: "public" });
  });

  it("halaman privat/admin/login tidak dapat dipublikasikan atau dikunci dari panel", () => {
    expect(validateVisibilityChange(admin, "public")).toMatch(/tidak dapat diubah/);
    expect(validateVisibilityChange(login, "private")).toMatch(/tidak dapat diubah/);
    expect(() => applyVisibilityChange({ overrides: {}, history: [] }, admin, "public", {}, "2026-12-25T00:00:00.000Z", "h1"))
      .toThrow(/tidak dapat diubah/);
  });

  it("sanitasi membuang override tak dikenal dan mempertahankan yang valid", () => {
    const clean = sanitizePageAccessSettings({
      overrides: { "publik-profil": "private", "privat-admin": "public", "tidak-ada": "private", "publik-berita": "aneh" },
      history: [{ id: "h1", routeId: "publik-profil", before: "public", after: "private", at: "2026-12-25T00:00:00.000Z" }],
    });
    expect(clean.overrides).toEqual({ "publik-profil": "private" });
    expect(clean.history).toHaveLength(1);
  });
});

describe("klasifikasi lampiran terpisah", () => {
  it("materi, pengumpulan, PPDB, daftar ulang, KOSP lengkap, dan dokumen internal bersifat privat", () => {
    const byId = Object.fromEntries(ATTACHMENT_ACCESS_ENTRIES.map((e) => [e.id, e.visibility]));
    expect(byId["lampiran-media-publikasi"]).toBe("public");
    expect(byId["lampiran-avatar"]).toBe("public");
    expect(byId["lampiran-materi"]).toBe("private");
    expect(byId["lampiran-pengumpulan"]).toBe("private");
    expect(byId["lampiran-ppdb"]).toBe("private");
    expect(byId["lampiran-daftar-ulang"]).toBe("private");
    expect(byId["lampiran-kosp-lengkap"]).toBe("private");
    expect(byId["lampiran-program-internal"]).toBe("private");
  });
});

describe("normalisasi path", () => {
  it("trailing slash dan query tidak mengubah klasifikasi", () => {
    expect(normalizePathname("/profil/guru/?x=1#frag")).toBe("/profil/guru");
    expect(getDefaultVisibility("/profil/guru/")).toBe("public");
  });
});
