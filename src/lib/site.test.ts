import { describe, expect, it } from "vitest";
import { NEWS_CATEGORIES, canonicalNewsCategory } from "./site";

describe("kategori berita", () => {
  it("menyediakan kategori bawaan baru termasuk inovasi/teknologi dan sosial/budaya", () => {
    expect(NEWS_CATEGORIES).toContain("Inovasi dan Teknologi");
    expect(NEWS_CATEGORIES).toContain("Sosial dan Budaya");
    expect(NEWS_CATEGORIES).toContain("Akademik");
    expect(new Set(NEWS_CATEGORIES).size).toBe(NEWS_CATEGORIES.length);
  });

  it("kanonikalisasi hanya untuk bawaan (kapitalisasi/spasi), kustom dipertahankan", () => {
    expect(canonicalNewsCategory("  inovasi   dan teknologi ")).toBe("Inovasi dan Teknologi");
    expect(canonicalNewsCategory("SOSIAL DAN BUDAYA")).toBe("Sosial dan Budaya");
    expect(canonicalNewsCategory("  Kegiatan   Robotik ")).toBe("Kegiatan Robotik");
    expect(canonicalNewsCategory("  ")).toBe("");
    expect(canonicalNewsCategory(null)).toBe("");
  });
});
