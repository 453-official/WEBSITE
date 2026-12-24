import { describe, expect, it } from "vitest";
import { uploadFilesSequentially, uploadManyMediaFiles, uploadMediaFile } from "./upload-media";

describe("uploadFilesSequentially", () => {
  it("memproses 3+ berkas sekaligus dan semuanya berhasil", async () => {
    const processed: string[] = [];
    const outcome = await uploadFilesSequentially(["a.jpg", "b.jpg", "c.jpg", "d.jpg"], async (name) => {
      processed.push(name);
      return `url-${name}`;
    });
    expect(processed).toEqual(["a.jpg", "b.jpg", "c.jpg", "d.jpg"]);
    expect(outcome.succeeded.map((s) => s.result)).toEqual(["url-a.jpg", "url-b.jpg", "url-c.jpg", "url-d.jpg"]);
    expect(outcome.failed).toEqual([]);
  });

  it("berkas yang gagal di tengah tidak menggagalkan berkas sesudahnya", async () => {
    const outcome = await uploadFilesSequentially(["satu.jpg", "rusak.jpg", "tiga.jpg"], async (name) => {
      if (name === "rusak.jpg") throw new Error("jaringan putus");
      return `url-${name}`;
    });
    expect(outcome.succeeded.map((s) => s.file)).toEqual(["satu.jpg", "tiga.jpg"]);
    expect(outcome.failed).toEqual([{ file: "rusak.jpg", message: "jaringan putus" }]);
  });

  it("berurutan, bukan paralel: tidak ada dua unggahan aktif bersamaan", async () => {
    let active = 0;
    let maxActive = 0;
    const outcome = await uploadFilesSequentially([1, 2, 3, 4], async (n) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return n * 2;
    });
    expect(maxActive).toBe(1);
    expect(outcome.succeeded.map((s) => s.result)).toEqual([2, 4, 6, 8]);
  });

  it("daftar kosong menghasilkan hasil kosong tanpa galat", async () => {
    const outcome = await uploadFilesSequentially([], async (x: string) => x);
    expect(outcome).toEqual({ succeeded: [], failed: [] });
  });

  it("semua gagal tetap mengembalikan daftar galat per berkas (tidak melempar)", async () => {
    const outcome = await uploadFilesSequentially(["a.jpg", "b.jpg"], async () => {
      throw new Error("server menolak");
    });
    expect(outcome.succeeded).toEqual([]);
    expect(outcome.failed.map((f) => f.file)).toEqual(["a.jpg", "b.jpg"]);
  });
});

describe("uploadManyMediaFiles (mode simulasi tanpa Supabase)", () => {
  it("mengunggah banyak berkas dan melaporkan setiap keberhasilan lewat onUploaded", async () => {
    const files = ["satu.jpg", "dua.jpg", "tiga.jpg"].map((name) => new File(["isi"], name, { type: "image/jpeg" }));
    const urls: string[] = [];
    const progress: string[] = [];
    const outcome = await uploadManyMediaFiles(files, "news-images", {
      onUploaded: (url) => urls.push(url),
      onProgress: (settled, total) => progress.push(`${settled}/${total}`),
    });
    expect(outcome.failed).toEqual([]);
    expect(outcome.succeeded).toHaveLength(3);
    expect(urls).toHaveLength(3);
    expect(progress).toEqual(["1/3", "2/3", "3/3"]);
  });

  it("satu berkas raksasa gagal dengan namanya, berkas lain tetap terunggah", async () => {
    const big = new File([new Uint8Array(11 * 1024 * 1024)], "raksasa.jpg", { type: "image/jpeg" });
    const small = new File(["isi"], "kecil.jpg", { type: "image/jpeg" });
    const outcome = await uploadManyMediaFiles([big, small], "news-images");
    expect(outcome.succeeded.map((s) => s.file.name)).toEqual(["kecil.jpg"]);
    expect(outcome.failed).toHaveLength(1);
    expect(outcome.failed[0]?.file.name).toBe("raksasa.jpg");
    expect(outcome.failed[0]?.message).toContain("raksasa.jpg");
  });
});

describe("uploadMediaFile", () => {
  it("menolak gambar >10 MB dengan pesan berisi nama berkas", async () => {
    const big = new File([new Uint8Array(11 * 1024 * 1024)], "foto-besar.jpg", { type: "image/jpeg" });
    await expect(uploadMediaFile(big, "news-images")).rejects.toThrow(/foto-besar\.jpg/);
  });

  it("menolak video biasa >25 MB", async () => {
    const big = new File([new Uint8Array(26 * 1024 * 1024)], "video.mp4", { type: "video/mp4" });
    await expect(uploadMediaFile(big, "news-videos")).rejects.toThrow(/video\.mp4/);
  });
});
