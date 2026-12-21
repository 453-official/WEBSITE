import { afterEach, describe, expect, it } from "vitest";
import { orderCategoriesWithPrimary, resolvePrimaryCategory } from "./sso-access";
import { signSsoToken, verifySsoToken } from "./sso";

const savedSecret = process.env.SSO_TOKEN_SECRET;

afterEach(() => {
  if (savedSecret === undefined) delete process.env.SSO_TOKEN_SECRET;
  else process.env.SSO_TOKEN_SECRET = savedSecret;
});

describe("kategori primary SSO", () => {
  it("primary X => X paling depan dan klaim primary = X", () => {
    const primary = resolvePrimaryCategory("X", [{ code: "A", isPrimary: true }, { code: "B" }]);
    expect(primary).toBe("X");
    const ordered = orderCategoriesWithPrimary(["A", "B", "X"], primary);
    expect(ordered.categories).toEqual(["X", "A", "B"]);
    expect(ordered.primary).toBe("X");
  });

  it("tanpa cookie => fallback ke is_primary", () => {
    expect(resolvePrimaryCategory(null, [{ code: "A" }, { code: "B", isPrimary: true }])).toBe("B");
  });

  it("tanpa cookie dan tanpa is_primary => urutan lama dipertahankan", () => {
    expect(resolvePrimaryCategory(undefined, [{ code: "A" }, { code: "B" }])).toBeNull();
    const ordered = orderCategoriesWithPrimary(["A", "B"], null);
    expect(ordered.categories).toEqual(["A", "B"]);
    expect(ordered.primary).toBeNull();
  });

  it("primary tidak ada di daftar => ditaruh paling depan tepat satu kali", () => {
    const ordered = orderCategoriesWithPrimary(["A", "X", "B"], "X");
    expect(ordered.categories).toEqual(["X", "A", "B"]);
    expect(ordered.categories.filter((c) => c === "X")).toHaveLength(1);
  });

  it("klaim primary ikut tertandatangani di kode SSO", () => {
    process.env.SSO_TOKEN_SECRET = "rahasia-uji-yang-cukup-panjang-1234567890";
    const code = signSsoToken({ sub: "u1", primary: "X", purpose: "sso-code" }, 60);
    expect(verifySsoToken<{ primary?: string; purpose?: string }>(code)?.primary).toBe("X");
  });
});
