import { describe, expect, it } from "vitest";
import { newsToRow, rowToNews, type NewsRow } from "./news-db";
import type { NewsArticle } from "@/types";

const base: NewsArticle = {
  id: "", slug: "uji", title: "Uji", category: "Inovasi dan Teknologi", publishedAt: "", author: "",
  summary: "Ringkasan", content: "<p>Isi berita</p>", thumbnail: "https://contoh.id/thumb.jpg",
  images: [
    { src: "https://contoh.id/satu.jpg", caption: "Satu" },
    { src: "https://contoh.id/dua.jpg", caption: "Dua & <b>tebal</b>" },
  ],
  tags: [], relatedIds: [], status: "published", createdAt: "", updatedAt: "",
};

describe("persistensi foto pendukung berita", () => {
  it("round-trip simpan→muat mempertahankan semua foto pendukung", () => {
    const row = newsToRow(base);
    expect(row.content_html).toContain('data-support-photo="1"');
    const loaded = rowToNews(row as NewsRow);
    expect(loaded.images.map((i) => i.src)).toEqual(["https://contoh.id/satu.jpg", "https://contoh.id/dua.jpg"]);
    expect(loaded.images[0]?.caption).toBe("Satu");
    expect(loaded.content).not.toContain('data-support-photo');
    expect(loaded.content).toContain("<p>Isi berita</p>");
  });

  it("caption dengan HTML di-escape dan terbaca kembali sebagai teks", () => {
    const loaded = rowToNews(newsToRow(base) as NewsRow);
    expect(loaded.images[1]?.caption).toContain("<b>tebal</b>");
    expect(newsToRow(base).content_html).not.toContain("<b>tebal</b>");
  });

  it("duplikat src dan blob: URL dibuang", () => {
    const row = newsToRow({ ...base, images: [
      { src: "https://contoh.id/satu.jpg" },
      { src: "https://contoh.id/satu.jpg", caption: "duplikat" },
      { src: "blob:https://localhost/abc" },
    ] });
    const loaded = rowToNews(row as NewsRow);
    expect(loaded.images).toHaveLength(1);
  });

  it("konten lama tanpa penanda tetap utuh dan images kosong", () => {
    const loaded = rowToNews({ ...base, content_html: "<p>Lama</p>", images: undefined } as unknown as NewsRow);
    expect(loaded.images).toEqual([]);
    expect(loaded.content).toBe("<p>Lama</p>");
  });
});
