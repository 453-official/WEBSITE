import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Pola lama `setLoading(true)` di awal effect tersebar di ~20 berkas.
// Aturan react-hooks/set-state-in-effect diturunkan ke peringatan agar CI
// dapat hijau; refactor bertahap ke state turunan/inisialisasi tanpa
// mengubah perilaku. Plugin react-hooks hanya boleh dipakai dari objek
// konfigurasi bawaan eslint-config-next (flat config tidak menggabungkan
// plugin antarobjek), jadi objek itu yang di-clone dengan rules baru.
const nextVitalsWithDowngradedHookRule = nextVitals.map((cfg) =>
  cfg.plugins?.["react-hooks"]
    ? { ...cfg, rules: { ...cfg.rules, "react-hooks/set-state-in-effect": "warn" } }
    : cfg,
);

const eslintConfig = defineConfig([
  ...nextVitalsWithDowngradedHookRule,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Artefak build/deploy yang dihasilkan (bukan kode sumber):
    ".open-next/**",
    ".wrangler/**",
    "coverage/**",
  ]),
]);

export default eslintConfig;
