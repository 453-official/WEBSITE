import { describe, expect, it } from "vitest";
import { KOSP } from "./kosp";
import { KOSP_INTERNAL } from "./kosp-internal";

describe("pemisahan data KOSP publik/internal", () => {
  it("objek publik tidak membawa field tim/verifikator/NIP", () => {
    expect(KOSP).not.toHaveProperty("timPenyusun");
    expect(KOSP).not.toHaveProperty("penataLetak");
    expect(KOSP).not.toHaveProperty("penanggungJawab");
    expect(KOSP).not.toHaveProperty("ketuaKomite");
    expect(KOSP).not.toHaveProperty("pengawas");
    expect(KOSP).not.toHaveProperty("pembina");
  });

  it("serialisasi publik tidak mengandung nama/NIP internal", () => {
    const publik = JSON.stringify(KOSP);
    for (const secret of [KOSP_INTERNAL.pengawas.nip, KOSP_INTERNAL.pembina.nip, ...KOSP_INTERNAL.timPenyusun]) {
      expect(publik).not.toContain(secret);
    }
    expect(publik).not.toContain(KOSP_INTERNAL.pengawas.nama);
    expect(publik).not.toContain(KOSP_INTERNAL.pembina.nama);
  });

  it("informasi kelembagaan yang boleh publik tetap tersedia", () => {
    expect(KOSP.title).toContain("KOSP");
    expect(KOSP.academicYear).toBeTruthy();
    expect(KOSP.status).toBe("Disahkan");
    expect(KOSP.tanggalPengesahan).toBeTruthy();
    expect(KOSP.pengesahInstansi).toBeTruthy();
    expect(KOSP.visiKosp).toBeTruthy();
    expect(KOSP.landasan.length).toBeGreaterThan(0);
  });

  it("data internal sumber tetap dipertahankan di modul server", () => {
    expect(KOSP_INTERNAL.timPenyusun.length).toBeGreaterThan(0);
    expect(KOSP_INTERNAL.pengawas.nip).toBeTruthy();
    expect(KOSP_INTERNAL.pembina.nip).toBeTruthy();
  });
});
