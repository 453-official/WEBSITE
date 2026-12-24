import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Penerima sinkron SiKANDA → portal (tahap 1): cermin baca-saja data siswa.
 * Kontrak: /tmp/opencode/ep-src/docs/PORTAL-SYNC.md (payload v1).
 *
 * SERVER ONLY (dipakai route handler): memegang env SYNC_SECRET lewat
 * pemanggil dan menulis dengan service key. Jangan impor dari komponen client.
 *
 * Aturan yang dijaga di sini:
 * - Secret dibandingkan waktu-konstan (hash SHA-256 lalu timingSafeEqual)
 *   dan gagal tertutup bila secret server kosong.
 * - Hanya kolom payload v1 yang disimpan; field pribadi lain yang ikut
 *   terkirim dibuang oleh whitelist di parsePortalStudent.
 * - Upsert idempoten per sync_key (sourceId, fallback NISN): payload yang
 *   sama berulang menghasilkan data sama; versi yang menang adalah yang
 *   updatedAt-nya paling baru.
 */

export type PortalStudentStatus = "aktif" | "alumni" | "nonaktif";

export interface PortalMutation {
  kind: string;
  effectiveDate: string;
  note: string;
}

export interface PortalAchievement {
  title: string;
  level: string;
  issuer: string;
  achievedOn: string;
}

/** Baris cermin siap-tulis (nama kolom mengikuti tabel portal_student_mirror). */
export interface PortalStudentRow {
  sync_key: string;
  source_id: string | null;
  nisn: string | null;
  nis: string | null;
  full_name: string;
  class_name: string | null;
  status: PortalStudentStatus;
  graduation_year: string | null;
  mutations: PortalMutation[];
  achievements: PortalAchievement[];
  source_updated_at: string;
}

export const PORTAL_STUDENT_STATUSES: readonly PortalStudentStatus[] = ["aktif", "alumni", "nonaktif"];
export const MAX_PORTAL_STUDENTS = 5000;
const MAX_LIST_ITEMS = 50;
const TABLE = "portal_student_mirror";

/** Perbandingan rahasia waktu-konstan; gagal tertutup bila salah satu kosong. */
export function isSyncSecretValid(provided: string | null | undefined, expected: string | undefined): boolean {
  if (!expected || !provided) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function strField(value: unknown, max: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).trim().slice(0, max);
}

function nullableStr(value: unknown, max: number): string | null {
  const s = strField(value, max);
  return s ? s : null;
}

function parseMutationList(value: unknown): PortalMutation[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) return null;
  const out: PortalMutation[] = [];
  for (const item of value.slice(0, MAX_LIST_ITEMS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const m = item as Record<string, unknown>;
    out.push({
      kind: strField(m.kind, 64),
      effectiveDate: strField(m.effectiveDate, 32),
      note: strField(m.note, 500),
    });
  }
  return out;
}

function parseAchievementList(value: unknown): PortalAchievement[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) return null;
  const out: PortalAchievement[] = [];
  for (const item of value.slice(0, MAX_LIST_ITEMS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const a = item as Record<string, unknown>;
    out.push({
      title: strField(a.title, 200),
      level: strField(a.level, 64),
      issuer: strField(a.issuer, 200),
      achievedOn: strField(a.achievedOn, 32),
    });
  }
  return out;
}

/**
 * Ubah satu entri payload menjadi baris cermin lewat WHITELIST ketat.
 * Field apa pun di luar payload v1 (NIK, alamat, kontak, data orang tua,
 * nilai, dsb. — termasuk field pribadi di dalam item mutations/achievements)
 * dibuang dan tidak pernah masuk ke baris hasil.
 */
export function parsePortalStudent(raw: unknown): { row: PortalStudentRow } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "Entri siswa bukan objek." };
  const s = raw as Record<string, unknown>;

  const sourceId = nullableStr(s.sourceId, 128);
  const nisn = nullableStr(s.nisn, 64);
  if (!sourceId && !nisn) return { error: "sourceId dan nisn kosong; minimal satu wajib ada." };

  const fullName = strField(s.fullName, 200);
  if (!fullName) return { error: "fullName kosong." };

  const statusRaw = strField(s.status, 32).toLowerCase();
  if (!(PORTAL_STUDENT_STATUSES as readonly string[]).includes(statusRaw)) {
    return { error: `status harus salah satu dari ${PORTAL_STUDENT_STATUSES.join(" | ")}.` };
  }

  const updatedRaw = typeof s.updatedAt === "string" ? s.updatedAt.trim() : "";
  const updatedMs = updatedRaw ? Date.parse(updatedRaw) : Number.NaN;
  if (!Number.isFinite(updatedMs)) return { error: "updatedAt tidak valid." };

  const mutations = parseMutationList(s.mutations);
  if (!mutations) return { error: "mutations harus berupa array." };
  const achievements = parseAchievementList(s.achievements);
  if (!achievements) return { error: "achievements harus berupa array." };

  return {
    row: {
      sync_key: sourceId ?? `nisn:${nisn}`,
      source_id: sourceId,
      nisn,
      nis: nullableStr(s.nis, 64),
      full_name: fullName,
      class_name: nullableStr(s.className, 64),
      status: statusRaw as PortalStudentStatus,
      graduation_year: nullableStr(s.graduationYear, 16),
      mutations,
      achievements,
      source_updated_at: new Date(updatedMs).toISOString(),
    },
  };
}

/** Satu baris per sync_key: updatedAt terbaru menang; seri → kemunculan terakhir menang. */
export function dedupePortalStudents(rows: readonly PortalStudentRow[]): PortalStudentRow[] {
  const byKey = new Map<string, PortalStudentRow>();
  for (const row of rows) {
    const prev = byKey.get(row.sync_key);
    if (!prev || Date.parse(row.source_updated_at) >= Date.parse(prev.source_updated_at)) {
      byKey.set(row.sync_key, row);
    }
  }
  return [...byKey.values()];
}

/**
 * Pilih baris yang perlu ditulis: hanya bila belum ada di cermin atau
 * updatedAt-nya lebih baru dari versi tersimpan. Payload sama yang dikirim
 * ulang menghasilkan daftar kosong (idempoten).
 */
export function pickPortalStudentsToUpsert(
  incoming: readonly PortalStudentRow[],
  existingUpdatedAtByKey: ReadonlyMap<string, string>
): { toUpsert: PortalStudentRow[]; unchangedCount: number } {
  const toUpsert: PortalStudentRow[] = [];
  let unchangedCount = 0;
  for (const row of incoming) {
    const existing = existingUpdatedAtByKey.get(row.sync_key);
    if (existing === undefined || Date.parse(row.source_updated_at) > Date.parse(existing)) {
      toUpsert.push(row);
    } else {
      unchangedCount += 1;
    }
  }
  return { toUpsert, unchangedCount };
}

export interface PortalSyncResult {
  status: number;
  payload: Record<string, unknown>;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Terapkan payload v1 ke tabel cermin. Dipanggil route handler SETELAH
 * verifikasi secret. Tidak pernah melempar untuk galat input/klien database
 * yang umum — galat dilaporkan sebagai status HTTP agar SiKANDA menampilkannya.
 */
export async function applyPortalSync(sb: SupabaseClient | null, body: unknown): Promise<PortalSyncResult> {
  if (!sb) {
    return { status: 503, payload: { ok: false, error: "Layanan database belum dikonfigurasi di server." } };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { status: 400, payload: { ok: false, error: "Body harus berupa objek payload v1." } };
  }
  const envelope = body as Record<string, unknown>;
  if (envelope.version !== 1) {
    return { status: 400, payload: { ok: false, error: "Versi payload tidak didukung; endpoint ini menerima version 1." } };
  }
  if (!Array.isArray(envelope.students)) {
    return { status: 400, payload: { ok: false, error: "students wajib berupa array." } };
  }
  if (envelope.students.length > MAX_PORTAL_STUDENTS) {
    return { status: 413, payload: { ok: false, error: `students melebihi batas ${MAX_PORTAL_STUDENTS} per permintaan; kirim dalam beberapa batch.` } };
  }

  const parsed: PortalStudentRow[] = [];
  const rejected: { index: number; error: string }[] = [];
  envelope.students.forEach((raw, index) => {
    const result = parsePortalStudent(raw);
    if ("row" in result) parsed.push(result.row);
    else rejected.push({ index, error: result.error });
  });
  const deduped = dedupePortalStudents(parsed);

  const existingByKey = new Map<string, string>();
  for (const keys of chunk(deduped.map((r) => r.sync_key), 500)) {
    if (!keys.length) continue;
    const { data, error } = await sb.from(TABLE).select("sync_key, source_updated_at").in("sync_key", keys);
    if (error) return { status: 500, payload: { ok: false, error: `Gagal membaca cermin siswa: ${error.message}` } };
    for (const row of (data ?? []) as { sync_key: string; source_updated_at: string }[]) {
      existingByKey.set(row.sync_key, row.source_updated_at);
    }
  }

  const { toUpsert, unchangedCount } = pickPortalStudentsToUpsert(deduped, existingByKey);
  const syncedAt = new Date().toISOString();
  for (const rows of chunk(toUpsert, 500)) {
    const { error } = await sb
      .from(TABLE)
      .upsert(rows.map((r) => ({ ...r, synced_at: syncedAt })), { onConflict: "sync_key" });
    if (error) return { status: 500, payload: { ok: false, error: `Gagal menyimpan cermin siswa: ${error.message}` } };
  }

  // Transisi kunci: siswa yang dulu tersinkron lewat fallback NISN kini punya
  // sourceId. Buang baris fallback yang tidak lebih baru agar tidak dobel.
  for (const row of toUpsert) {
    if (row.source_id && row.nisn) {
      const { error } = await sb.from(TABLE).delete().eq("sync_key", `nisn:${row.nisn}`).lte("source_updated_at", row.source_updated_at);
      if (error) return { status: 500, payload: { ok: false, error: `Gagal membersihkan baris NISN lama: ${error.message}` } };
    }
  }

  return {
    status: 200,
    payload: {
      ok: true,
      version: 1,
      received: envelope.students.length,
      accepted: deduped.length,
      rejected,
      upserted: toUpsert.length,
      unchanged: unchangedCount,
    },
  };
}
