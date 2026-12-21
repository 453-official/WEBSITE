import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const ACTIVE_CATEGORY_COOKIE = "smp453_active_category";

export async function GET() {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ user: null });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ user: null });

  const admin = createAdminSupabase();
  const db = admin ?? sb;

  const { data: profile } = await db
    .from("profiles")
    .select("id,name,email,role,active,verification_status,approval_note,whatsapp,identity_masked,registered_group,master_ref_type,teaching_subjects,avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const { data: rels } = await db
    .from("user_categories")
    .select("is_primary, access_categories(id,code,label,description,dashboard_path,legacy_role)")
    .eq("user_id", user.id)
    .is("revoked_at", null);

  const categories = ((rels ?? []) as unknown as { is_primary: boolean | null; access_categories: Record<string, unknown> | null }[])
    .filter((r) => r.access_categories)
    .map((r): Record<string, unknown> & { isPrimary: boolean; code?: string } => ({ ...(r.access_categories as Record<string, unknown>), isPrimary: Boolean(r.is_primary) }));

  const cookieStore = await cookies();
  const activeCode = cookieStore.get(ACTIVE_CATEGORY_COOKIE)?.value ?? null;
  const active = categories.find((c) => c.code === activeCode) ?? categories.find((c) => c.isPrimary) ?? categories[0] ?? null;

  const isSuperAdmin = profile?.role === "administrator" || categories.some((c) => String((c as { legacy_role?: string }).legacy_role ?? "") === "administrator");

  return NextResponse.json({
    isSuperAdmin,
    user: {
      id: user.id,
      email: user.email,
      emailConfirmed: Boolean(user.email_confirmed_at),
      name: profile?.name,
      role: profile?.role,
      active: profile?.active,
      verificationStatus: profile?.verification_status,
      approvalNote: profile?.approval_note,
      whatsapp: profile?.whatsapp,
      teachingSubjects: profile?.teaching_subjects,
      identityMasked: profile?.identity_masked,
      registeredGroup: profile?.registered_group,
      avatarUrl: profile?.avatar_url ?? null,
    },
    categories,
    activeCategory: active,
    // Nilai cookie sesungguhnya (null bila belum dipilih): pemanggil dapat
    // membedakan "sudah memilih" dari sekadar fallback is_primary/urutan.
    activeCode: activeCode && categories.some((c) => c.code === activeCode) ? activeCode : null,
  });
}
