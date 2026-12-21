import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { createServerSupabase } from "@/lib/supabase/server";
import { MAX_IMPORT_BYTES } from "@/lib/calendar-import";

/**
 * Ekstrak teks dari PDF kalender pendidikan untuk pratinjau impor.
 * Hanya staf admin berwenang; berkas dibatasi 2 MB dan tidak disimpan.
 * PDF hasil pindaian (tanpa lapisan teks) ditolak dengan pesan jelas.
 */
export async function POST(req: Request) {
  const sb = await createServerSupabase();
  const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
  if (!user || !sb) return NextResponse.json({ error: "Sesi tidak valid. Masuk lagi." }, { status: 401 });
  const { data: profile } = await sb.from("profiles").select("role,active").eq("id", user.id).maybeSingle();
  const role = String(profile?.role ?? "");
  const allowed = profile && profile.active !== false && ["administrator", "admin_pengelola", "kepala_sekolah"].includes(role);
  if (!allowed) return NextResponse.json({ error: "Hanya administrator sekolah yang dapat mengimpor kalender." }, { status: 403 });

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("file");
    if (f instanceof File) file = f;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "Berkas PDF wajib disertakan." }, { status: 400 });
  if (!/\.pdf$/i.test(file.name)) return NextResponse.json({ error: "Hanya berkas .pdf yang diterima di jalur ini." }, { status: 400 });
  if (file.size > MAX_IMPORT_BYTES) return NextResponse.json({ error: "Berkas terlalu besar (maksimum 2 MB)." }, { status: 413 });

  try {
    const doc = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(doc, { mergePages: true });
    const merged = (Array.isArray(text) ? text.join("\n") : String(text ?? "")).trim();
    if (!merged) {
      return NextResponse.json(
        { error: "PDF ini tidak memiliki lapisan teks (kemungkinan hasil pindaian/gambar). OCR belum didukung — silakan isi agendanya manual atau gunakan .ics/.csv/.xlsx." },
        { status: 422 },
      );
    }
    return NextResponse.json({ text: merged });
  } catch {
    return NextResponse.json({ error: "PDF tidak dapat dibaca. Pastikan berkas tidak rusak/terkunci kata sandi." }, { status: 422 });
  }
}
