import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { enqueueGalleryMirror, syncCompletedGalleryMirrors } from "@/lib/drive-mirror-server";

const ADMIN_ROLES = ["administrator", "admin_pengelola", "kepala_sekolah", "teacher", "guru"];

/**
 * Antrekan cermin Google Drive untuk berkas galeri/media website.
 * Dipanggil browser admin sesaat setelah unggahan Supabase Storage berhasil;
 * worker di E-PRESENSI (Edge Function google-drive) yang mengirim ke Drive.
 * Best-effort: kegagalan antre tidak menggagalkan unggahan galeri.
 */
async function requireAdmin() {
  const userSb = await createServerSupabase();
  if (!userSb) return { error: NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 }) };
  const {
    data: { user }
  } = await userSb.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 }) };
  const { data: profile } = await userSb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  let allowed = (profile as { active?: boolean } | null)?.active !== false && ADMIN_ROLES.includes(String((profile as { role?: string } | null)?.role ?? ""));
  if (!allowed) {
    const { data: rels } = await userSb.from("user_categories").select("category_id").eq("user_id", user.id).is("revoked_at", null);
    const ids = ((rels ?? []) as { category_id?: string }[]).map((r) => r.category_id).filter((x): x is string => Boolean(x));
    if (ids.length > 0) {
      const { data: cats } = await userSb.from("access_categories").select("legacy_role,active").in("id", ids);
      allowed = ((cats ?? []) as { legacy_role?: string; active?: boolean }[]).some(
        (c) => c.active !== false && ADMIN_ROLES.includes(String(c.legacy_role ?? ""))
      );
    }
  }
  if (!allowed) {
    return { error: NextResponse.json({ error: "Hanya admin/guru sekolah yang dapat mengarsipkan ke Drive." }, { status: 403 }) };
  }
  return { error: null };
}

interface MirrorBody {
  storagePath?: string;
  publicUrl?: string;
  parentCategory?: string;
  category?: string;
  academicYear?: string;
  fileName?: string;
  mimeType?: string;
  folderPath?: string;
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  let body: MirrorBody;
  try {
    body = (await req.json()) as MirrorBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const storagePath = String(body.storagePath ?? "").trim();
  if (!storagePath || storagePath.length > 500) {
    return NextResponse.json({ error: "storagePath wajib diisi." }, { status: 400 });
  }
  const queued = await enqueueGalleryMirror({
    storagePath,
    publicUrl: body.publicUrl ? String(body.publicUrl) : undefined,
    parentCategory: body.parentCategory ? String(body.parentCategory) : undefined,
    category: body.category ? String(body.category) : undefined,
    academicYear: body.academicYear ? String(body.academicYear) : undefined,
    fileName: body.fileName ? String(body.fileName) : undefined,
    mimeType: body.mimeType ? String(body.mimeType) : undefined,
    folderPath: body.folderPath ? String(body.folderPath) : undefined
  });
  return NextResponse.json({ ok: true, queued });
}

/** Sinkronkan hasil cermin selesai (synced) dari E-PRESENSI ke galeri_photos. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const result = await syncCompletedGalleryMirrors();
  return NextResponse.json({ ok: true, ...result });
}
