import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { applyPortalSync, isSyncSecretValid } from "@/lib/portal/sync-siswa";

/**
 * Penerima sinkron siswa SiKANDA → portal (payload v1).
 * Kontrak: docs/PORTAL-SYNC.md di SiKANDA.
 *
 * Keamanan: header x-sync-secret diverifikasi (waktu-konstan) terhadap env
 * server SYNC_SECRET SEBELUM body diproses; gagal tertutup (401/503) bila
 * secret salah atau belum diatur. Nilai secret tidak pernah dicatat ke log.
 * Penulisan memakai service key server-side saja.
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const expected = process.env.SYNC_SECRET ?? "";
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "Sinkronisasi portal belum dikonfigurasi di server (SYNC_SECRET kosong)." },
      { status: 503 }
    );
  }
  if (!isSyncSecretValid(req.headers.get("x-sync-secret"), expected)) {
    return NextResponse.json({ ok: false, error: "Rahasia sinkron tidak valid." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = (await req.json()) as unknown;
  } catch {
    return NextResponse.json({ ok: false, error: "Body JSON tidak valid." }, { status: 400 });
  }

  const { status, payload } = await applyPortalSync(createAdminSupabase(), body);
  // Log hanya hitungan agregat — tidak ada secret maupun data siswa.
  console.info(
    `[portal-sync] status=${status} received=${String(payload.received ?? 0)} upserted=${String(payload.upserted ?? 0)} unchanged=${String(payload.unchanged ?? 0)} rejected=${Array.isArray(payload.rejected) ? payload.rejected.length : 0}`
  );
  return NextResponse.json(payload, { status });
}
