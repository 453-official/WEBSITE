import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { signSsoToken, verifySsoToken } from "./sso";

const saved = {
  sso: process.env.SSO_TOKEN_SECRET,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  nodeEnv: process.env.NODE_ENV,
};

beforeEach(() => {
  process.env.SSO_TOKEN_SECRET = "rahasia-uji-yang-cukup-panjang-1234567890";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

afterEach(() => {
  const restore = (key: string, value: string | undefined) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };
  restore("SSO_TOKEN_SECRET", saved.sso);
  restore("SUPABASE_SERVICE_ROLE_KEY", saved.service);
  restore("NODE_ENV", saved.nodeEnv);
});

describe("sso token", () => {
  it("sign lalu verify mengembalikan payload", () => {
    const token = signSsoToken({ sub: "user-1", purpose: "access" }, 60);
    const payload = verifySsoToken<{ sub?: string; purpose?: string }>(token);
    expect(payload?.sub).toBe("user-1");
    expect(payload?.purpose).toBe("access");
  });

  it("token kedaluwarsa ditolak", () => {
    const token = signSsoToken({ sub: "user-1" }, -10);
    expect(verifySsoToken(token)).toBeNull();
  });

  it("tanda tangan salah ditolak", () => {
    const token = signSsoToken({ sub: "user-1" }, 60);
    const [header, body] = token.split(".");
    expect(verifySsoToken(`${header}.${body}.tanda-tangan-palsu`)).toBeNull();
    const sabotaged = `${header}.${body}.${token.split(".")[2].slice(0, -2)}xx`;
    expect(verifySsoToken(sabotaged)).toBeNull();
  });

  it("token bukan tiga bagian ditolak", () => {
    expect(verifySsoToken("bukan-token")).toBeNull();
  });

  it("secret kosong di produksi: sign melempar pesan jelas, verify menolak", () => {
    delete process.env.SSO_TOKEN_SECRET;
    Object.assign(process.env, { NODE_ENV: "production" });
    expect(() => signSsoToken({ sub: "x" }, 60)).toThrow(/SSO_TOKEN_SECRET/);
    const token = (() => {
      process.env.SSO_TOKEN_SECRET = "sementara";
      const t = signSsoToken({ sub: "x" }, 60);
      delete process.env.SSO_TOKEN_SECRET;
      return t;
    })();
    expect(verifySsoToken(token)).toBeNull();
  });

  it("kunci service-role Supabase tidak dipakai sebagai cadangan", () => {
    delete process.env.SSO_TOKEN_SECRET;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "kunci-service-role";
    Object.assign(process.env, { NODE_ENV: "production" });
    expect(() => signSsoToken({ sub: "x" }, 60)).toThrow(/SSO_TOKEN_SECRET/);
  });

  it("mode pengembangan tetap memakai default lokal", () => {
    delete process.env.SSO_TOKEN_SECRET;
    Object.assign(process.env, { NODE_ENV: "development" });
    const token = signSsoToken({ sub: "dev" }, 60);
    expect(verifySsoToken<{ sub?: string }>(token)?.sub).toBe("dev");
  });
});
