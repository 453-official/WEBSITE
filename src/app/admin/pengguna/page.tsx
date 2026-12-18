"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface ProfileRow { id: string; name: string; email: string | null; role: string; active: boolean; student_id: string | null; class_id: string | null }
interface RefOption { id: string; label: string }

const ROLES = ["administrator", "admin_pengelola", "kepala_sekolah", "wali_kelas", "guru", "siswa", "viewer"];
const ROLE_LABELS: Record<string, string> = {
  administrator: "Super Administrator",
  admin_pengelola: "Admin (konten)",
  kepala_sekolah: "Kepala Sekolah",
  wali_kelas: "Wali Kelas",
  guru: "Guru",
  siswa: "Siswa",
  viewer: "Viewer",
};

export default function Page() {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [studentOptions, setStudentOptions] = useState<RefOption[]>([]);
  const [classOptions, setClassOptions] = useState<RefOption[]>([]);
  const [loading, setLoading] = useState(configured);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "guru" });
  const [creating, setCreating] = useState(false);
  const [createdMsg, setCreatedMsg] = useState<string | null>(null);

  const refresh = async () => {
    const sb = createClient();
    if (!sb) return;
    const [{ data, error: err }, { data: studs }, { data: cls }] = await Promise.all([
      sb.from("profiles").select("id,name,email,role,active,student_id,class_id"),
      sb.from("students").select("id,name,nis").order("name", { ascending: true }),
      sb.from("classes").select("id,name").order("name", { ascending: true }),
    ]);
    if (err) setError(err.message);
    else setRows(((data ?? []) as ProfileRow[]).map((r) => ({ ...r, role: r.role || "viewer", active: r.active !== false })));
    setStudentOptions(((studs ?? []) as { id: string; name: string; nis: string | null }[]).map((s) => ({ id: s.id, label: s.nis ? `${s.name} (${s.nis})` : s.name })));
    setClassOptions(((cls ?? []) as { id: string; name: string }[]).map((c) => ({ id: c.id, label: c.name })));
  };

  useEffect(() => {
    if (!configured) return;
    let active = true;
    (async () => {
      await refresh();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
    // refresh membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, [configured]);

  const patchRow = (id: string, patch: Partial<ProfileRow>) => setRows((arr) => arr.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const save = async (row: ProfileRow) => {
    setBusyId(row.id); setSavedId(null); setError(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error: err } = await sb.from("profiles").update({ name: row.name, role: row.role, active: row.active, student_id: row.student_id || null, class_id: row.class_id || null }).eq("id", row.id);
      if (err) throw new Error(err.message);
      setSavedId(row.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyimpan."); }
    finally { setBusyId(null); }
  };

  const removeUser = async (row: ProfileRow) => {
    if (row.active) { setError("Akun masih aktif. Nonaktifkan dulu (dan pastikan sudah tidak aktif/pindah sekolah) sebelum menghapus."); return; }
    const ok = window.confirm(`Hapus akun "${row.name}" (${row.email ?? "tanpa email"}) secara permanen?\n\nTindakan ini tidak bisa dibatalkan. Akun hanya boleh dihapus bila sudah tidak aktif/pindah sekolah dan tidak lagi terhubung ke data induk aktif.`);
    if (!ok) return;
    setBusyId(row.id); setSavedId(null); setError(null);
    try {
      const res = await fetch("/api/admin/users", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menghapus akun.");
      setRows((arr) => arr.filter((r) => r.id !== row.id));
      setSavedId(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menghapus akun."); }
    finally { setBusyId(null); }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true); setCreatedMsg(null); setError(null);
    try {
      const res = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newUser) });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: { email?: string } };
      if (!res.ok) throw new Error(data.error ?? "Gagal membuat akun.");
      setCreatedMsg(`Akun ${data.user?.email ?? newUser.email} berhasil dibuat. Pengguna dapat login dengan email dan kata sandi yang diatur.`);
      setNewUser({ name: "", email: "", password: "", role: "guru" });
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal membuat akun."); }
    finally { setCreating(false); }
  };

  return (<><AdminPageHeader title="Manajemen pengguna" description="Kelola profil & peran pengguna dari Supabase. Hanya administrator penuh. Akun baru dibuat lewat formulir di bawah (server-side, aman)." />
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!configured && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Supabase belum terkonfigurasi; daftar pengguna asli tidak dapat dimuat.</p>}
    <Card className="mb-5 border bg-white p-5">
      <h2 className="mb-3 font-bold text-navy-deep">Buat akun baru</h2>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={createUser}>
        <label className="grid gap-1 text-sm"><span className="font-medium">Nama lengkap</span><input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} required className="rounded-lg border px-3 py-2" placeholder="Nama pengguna" /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Email</span><input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} required className="rounded-lg border px-3 py-2" placeholder="nama@sekolah…" /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Kata sandi sementara (min. 8 karakter)</span><input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} required minLength={8} className="rounded-lg border px-3 py-2" autoComplete="new-password" /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Peran</span>
          <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="rounded-lg border px-3 py-2">
            {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={creating || !configured}>{creating ? "Membuat akun…" : "Buat akun"}</Button>
          {createdMsg && <span className="text-sm text-emerald-700">{createdMsg}</span>}
        </div>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">Akun langsung aktif (email terkonfirmasi). Sampaikan email + kata sandi sementara secara aman; pengguna dapat menggantinya setelah login. Hapus akun hanya untuk guru/tendik/siswa yang <strong>sudah tidak aktif atau pindah sekolah</strong> — akun aktif atau yang masih terhubung ke data induk aktif tidak dapat dihapus.</p>
    </Card>
    <Card className="border bg-white p-5">
      {loading ? <p className="text-sm text-muted-foreground">Memuat…</p> : rows.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada profil pengguna.</p> : (
        <div className="grid gap-3">
          {rows.map((r) => (
            <div key={r.id} className="grid gap-2 rounded-xl border p-3 md:grid-cols-[1fr_180px_180px_180px_auto_auto_auto_auto] md:items-center">
              <div>
                <input value={r.name} onChange={(e) => patchRow(r.id, { name: e.target.value })} aria-label="Nama pengguna" className="w-full rounded border px-2 py-1.5 text-sm" />
                <p className="mt-1 text-xs text-muted-foreground">{r.email ?? "Email tidak tercatat"}</p>
              </div>
              <label className="grid gap-1 text-xs"><span className="font-medium">Peran</span>
                <select value={r.role} onChange={(e) => patchRow(r.id, { role: e.target.value })} className="rounded border px-2 py-1.5 text-sm">
                  {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs"><span className="font-medium">Terhubung ke siswa (portal siswa)</span>
                <select value={r.student_id ?? ""} onChange={(e) => patchRow(r.id, { student_id: e.target.value || null })} className="rounded border px-2 py-1.5 text-sm">
                  <option value="">— Tidak terhubung —</option>
                  {studentOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs"><span className="font-medium">Kelas binaan (portal wali)</span>
                <select value={r.class_id ?? ""} onChange={(e) => patchRow(r.id, { class_id: e.target.value || null })} className="rounded border px-2 py-1.5 text-sm">
                  <option value="">— Tidak ada —</option>
                  {classOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={r.active} onChange={(e) => patchRow(r.id, { active: e.target.checked })} className="h-3.5 w-3.5 accent-royal" />Aktif</label>
              <Button size="sm" onClick={() => save(r)} disabled={busyId === r.id}>{busyId === r.id ? "Menyimpan…" : "Simpan"}</Button>
              <Button size="sm" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => removeUser(r)} disabled={busyId === r.id || r.active || r.role === "administrator"} title={r.role === "administrator" ? "Akun Super Administrator tidak dapat dihapus dari sini." : r.active ? "Nonaktifkan akun terlebih dahulu sebelum menghapus." : "Hapus akun permanen (hanya untuk yang sudah tidak aktif/pindah)."}>Hapus</Button>
              {savedId === r.id && <span className="text-xs text-emerald-700">Tersimpan</span>}
            </div>
          ))}
        </div>
      )}
    </Card></>);
}
