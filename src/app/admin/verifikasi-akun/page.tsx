"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Ban, CheckCircle2, Loader2, ShieldAlert, UserCheck, Wrench, XCircle } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

interface ProfileRow {
  id: string; name: string | null; email: string | null; role: string | null; active: boolean | null;
  whatsapp: string | null; verification_status: string | null; approval_note: string | null;
  identity_masked: string | null; registered_group: string | null; master_ref_type: string | null; created_at: string | null;
}
interface Category { id: string; code: string; label: string; dashboard_path: string; legacy_role: string }
interface UserCat { user_id: string; category_id: string; is_primary: boolean | null }

const STATUS_LABEL: Record<string, string> = {
  menunggu_verifikasi_email: "Menunggu verifikasi email",
  menunggu_persetujuan: "Menunggu persetujuan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  perbaikan_diminta: "Perbaikan diminta",
  ditangguhkan: "Ditangguhkan",
};

export default function Page() {
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [userCats, setUserCats] = useState<UserCat[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [primary, setPrimary] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const sb = createClient();
    if (!sb) { setLoading(false); return; }
    const [{ data: profs }, { data: cats }, { data: rels }] = await Promise.all([
      sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(200),
      sb.from("access_categories").select("*").eq("active", true).order("sort_order"),
      sb.from("user_categories").select("user_id,category_id,is_primary").is("revoked_at", null),
    ]);
    // Tampilkan semua akun non-Super-Administrator: pendaftar mandiri yang menunggu
    // persetujuan maupun akun guru/siswa yang sudah disetujui (agar kategorinya
    // dapat ditetapkan/diubah kapan saja oleh Super Administrator).
    const rows = ((profs ?? []) as ProfileRow[]).filter((p) => p.role !== "administrator");
    setUsers(rows);
    setCategories((cats ?? []) as Category[]);
    const relList = (rels ?? []) as UserCat[];
    setUserCats(relList);
    const sel: Record<string, string[]> = {};
    const prim: Record<string, string> = {};
    for (const r of relList) {
      sel[r.user_id] = [...(sel[r.user_id] ?? []), r.category_id];
      if (r.is_primary) prim[r.user_id] = r.category_id;
    }
    setSelected(sel);
    setPrimary(prim);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await refresh();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
    // refresh membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, []);

  const act = async (userId: string, action: string) => {
    setBusyId(userId); setError(null); setSavedId(null);
    try {
      const res = await fetch("/api/admin/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          action,
          categoryIds: selected[userId] ?? [],
          primaryCategoryId: primary[userId] ?? (selected[userId] ?? [])[0] ?? null,
          note: notes[userId] ?? "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan.");
      setSavedId(userId);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan perubahan.");
    } finally { setBusyId(null); }
  };

  const toggle = (userId: string, catId: string) =>
    setSelected((s) => {
      const cur = s[userId] ?? [];
      return { ...s, [userId]: cur.includes(catId) ? cur.filter((x) => x !== catId) : [...cur, catId] };
    });

  return (
    <>
      <AdminPageHeader title="Verifikasi & Persetujuan Akun" description="Periksa registrasi mandiri, setujui/tolak akun, dan tetapkan satu atau beberapa kategori akses untuk satu akun — termasuk akun guru/tenaga kependidikan dan siswa yang sudah disetujui. Pengguna tetap dapat login sebagai Viewer sebelum disetujui." />
      {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Memuat…</Card>
        : users.length === 0 ? <Card className="border bg-white p-5 text-sm text-muted-foreground">Belum ada pengguna. Akun yang dibuat administrator atau mendaftar mandiri akan muncul di sini.</Card>
        : (
          <div className="grid gap-3">
            {users.map((u) => {
              const sel = selected[u.id] ?? [];
              return (
                <Card key={u.id} className="border bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-navy-deep">{u.name || "Pengguna"}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {u.email ?? "-"}{u.whatsapp ? ` · WA ${u.whatsapp}` : ""}
                        {u.identity_masked ? ` · ${u.identity_masked}` : ""}
                        {u.registered_group ? ` · asal: ${u.registered_group}` : ""}
                        {u.created_at ? ` · daftar ${new Date(u.created_at).toLocaleDateString("id-ID")}` : ""}
                      </p>
                      <p className="mt-1 text-xs">
                        <span className="rounded-full bg-royal/10 px-2 py-0.5 font-bold text-royal">{STATUS_LABEL[u.verification_status ?? ""] ?? u.verification_status ?? "-"}</span>
                        <span className="ml-2 text-muted-foreground">peran profil: {u.role ?? "-"}{u.active === false ? " · NONAKTIF" : ""}</span>
                      </p>
                      {u.approval_note && <p className="mt-1 text-xs text-muted-foreground">Catatan terakhir: {u.approval_note}</p>}
                    </div>
                    {savedId === u.id && <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" aria-hidden /> Tersimpan</span>}
                  </div>

                  <fieldset className="mt-3">
                    <legend className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Kategori akses (centang untuk menetapkan)</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {categories.map((c) => (
                        <label key={c.id} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${sel.includes(c.id) ? "border-royal bg-royal/10 text-royal" : "bg-white text-muted-foreground hover:border-royal/40"}`}>
                          <input type="checkbox" className="h-3.5 w-3.5 accent-royal" checked={sel.includes(c.id)} onChange={() => toggle(u.id, c.id)} />
                          {c.label}
                        </label>
                      ))}
                    </div>
                    {sel.length > 0 && (
                      <label className="mt-2 grid max-w-xs gap-1 text-xs">
                        <span className="font-medium">Kategori utama</span>
                        <select value={primary[u.id] ?? sel[0]} onChange={(e) => setPrimary((p) => ({ ...p, [u.id]: e.target.value }))} className="rounded-lg border px-2 py-1.5 text-sm">
                          {sel.map((id) => { const c = categories.find((x) => x.id === id); return c ? <option key={id} value={id}>{c.label}</option> : null; })}
                        </select>
                      </label>
                    )}
                  </fieldset>

                  <label className="mt-3 grid gap-1 text-xs">
                    <span className="font-medium">Catatan administrator</span>
                    <input value={notes[u.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [u.id]: e.target.value }))} placeholder="Keterangan untuk pengguna (opsional)" className="rounded-lg border px-3 py-2 text-sm" />
                  </label>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" disabled={busyId === u.id} onClick={() => act(u.id, "approve")}><UserCheck className="h-4 w-4" aria-hidden /> Setujui & Tetapkan Kategori</Button>
                    <Button size="sm" variant="outline" disabled={busyId === u.id} onClick={() => act(u.id, "set_categories")}><ShieldAlert className="h-4 w-4" aria-hidden /> Simpan Kategori</Button>
                    <Button size="sm" variant="outline" disabled={busyId === u.id} onClick={() => act(u.id, "request_fix")}><Wrench className="h-4 w-4" aria-hidden /> Minta Perbaikan</Button>
                    <Button size="sm" variant="outline" className="text-red-700" disabled={busyId === u.id} onClick={() => act(u.id, "reject")}><XCircle className="h-4 w-4" aria-hidden /> Tolak</Button>
                    {u.active === false
                      ? <Button size="sm" variant="outline" disabled={busyId === u.id} onClick={() => act(u.id, "reactivate")}><BadgeCheck className="h-4 w-4" aria-hidden /> Aktifkan Kembali</Button>
                      : <Button size="sm" variant="outline" className="text-red-700" disabled={busyId === u.id} onClick={() => act(u.id, "suspend")}><Ban className="h-4 w-4" aria-hidden /> Tangguhkan</Button>}
                    {busyId === u.id && <Loader2 className="h-4 w-4 animate-spin self-center text-royal" aria-hidden />}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
    </>
  );
}
