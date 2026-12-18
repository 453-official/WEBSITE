"use client";

import Link from "next/link";

/** Error global (root layout gagal dimuat): halaman mandiri bergaya pemberitahuan sistem. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", background: "#0a1533", color: "#fff" }}>
        <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "3rem 1.25rem", textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-sekolah.png" alt="Logo SMP Empat Lima 3 Kedungpring" style={{ width: 80, height: 80, objectFit: "contain", background: "#fff", borderRadius: 20, padding: 6, boxSizing: "border-box" }} />
          <p style={{ marginTop: 24, fontSize: 12, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "#f59e42" }}>Sistem Maintenance</p>
          <h1 style={{ marginTop: 12, fontSize: 30, lineHeight: 1.2, maxWidth: 560 }}>Website Sedang Mengalami Gangguan Sementara</h1>
          <p style={{ marginTop: 12, maxWidth: 520, lineHeight: 1.7, color: "#cbd5e1" }}>
            Maaf, halaman tidak dapat dimuat saat ini karena sistem sedang dalam perbaikan/maintenance sesaat.
            Silakan coba lagi beberapa saat lagi — data sekolah tetap aman tersimpan.
          </p>
          <div style={{ marginTop: 28, display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <button type="button" onClick={() => reset()} style={{ background: "#f59e42", color: "#0a1533", fontWeight: 700, border: 0, borderRadius: 12, padding: "12px 24px", cursor: "pointer", fontSize: 15 }}>
              Coba Lagi
            </button>
            <Link href="/" style={{ border: "1px solid rgba(255,255,255,0.35)", color: "#fff", fontWeight: 600, borderRadius: 12, padding: "12px 24px", textDecoration: "none", fontSize: 15 }}>
              Kembali ke Beranda
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
