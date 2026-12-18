"use client";

import { useEffect, useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-kit";
import { RefCrud, type RefField } from "@/components/admin/ref-crud";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

type ProfileOpt = { id: string; label: string };
type LinkedTeacher = { id: string; name: string; user_id: string | null; accountLabel: string };

export default function Page() {
  const [teacherOptions, setTeacherOptions] = useState<{ value: string; label: string }[]>([]);
  const [classOptions, setClassOptions] = useState<{ value: string; label: string }[]>([]);
  const [profileOptions, setProfileOptions] = useState<ProfileOpt[]>([]);
  const [linked, setLinked] = useState<LinkedTeacher[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [profileId, setProfileId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const sb = createClient();
    if (!sb) return;
    const [{ data: teachers }, { data: classes }, { data: profiles }] = await Promise.all([
      sb.from("teachers").select("id,name,user_id").order("name", { ascending: true }),
      sb.from("classes").select("id,name").order("name", { ascending: true }),
      sb.from("profiles").select("id,name,email,role").order("name", { ascending: true }),
    ]);
    const tRows = ((teachers ?? []) as { id: string; name: string; user_id: string | null }[]);
    const pRows = ((profiles ?? []) as { id: string; name: string | null; email: string | null; role: string }[]);
    const pById = new Map(pRows.map((p) => [p.id, p]));
    setTeacherOptions(tRows.map((t) => ({ value: t.id, label: t.name })));
    setClassOptions(((classes ?? []) as { id: string; name: string }[]).map((c) => ({ value: c.id, label: c.name })));
    setProfileOptions(pRows.map((p) => ({ id: p.id, label: `${p.name ?? p.email ?? p.id} (${p.role})` })));
    setLinked(tRows.filter((t) => t.user_id).map((t) => ({
      id: t.id, name: t.name, user_id: t.user_id,
      accountLabel: (() => { const p = t.user_id ? pById.get(t.user_id) : undefined; return p ? `${p.name ?? p.email ?? ""} — ${p.email ?? ""}` : "(akun tidak ditemukan)"; })(),
    })));
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => { active = false; };
    // load membaca data lalu setState setelah await, bukan sinkron di body effect.
  }, []);

  const linkAccount = async () => {
    if (!teacherId || !profileId) { setMsg("Pilih data guru dan akun login terlebih dahulu."); return; }
    setBusy(true); setMsg(null);
    try {
      const sb = createClient();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { error } = await sb.from("teachers").update({ user_id: profileId }).eq("id", teacherId);
      if (error) throw new Error(error.message.includes("duplicate") || error.message.includes("unique") ? "Akun login ini sudah tertaut ke guru lain." : error.message);
      setMsg("Akun login berhasil ditautkan ke data guru. Penugasan kelasnya dapat diatur pada tabel di bawah.");
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal menautkan akun."); }
    finally { setBusy(false); }
  };

  const unlink = async (id: string) => {
    if (!window.confirm("Lepaskan tautan akun login dari guru ini? Penugasan kelasnya tetap tersimpan di data guru tersebut.")) return;
    const sb = createClient();
    if (!sb) return;
    await sb.from("teachers").update({ user_id: null }).eq("id", id);
    await load();
  };

  const fields: RefField[] = [
    { key: "teacher_id", label: "Guru", type: "select", options: teacherOptions },
    { key: "class_id", label: "Kelas", type: "select", options: classOptions },
    { key: "subject", label: "Mata pelajaran (opsional)", placeholder: "cth. Matematika" },
  ];

  return (
    <>
      <AdminPageHeader title="Penugasan guru ke kelas" description="Tautkan akun login guru ke data induknya, lalu tetapkan kelas & mata pelajaran yang diampu. Ringkasan dan jadwal portal guru membaca penugasan resmi ini. Khusus Super Administrator." />
      <Card className="mb-6 border bg-white p-5">
        <h2 className="font-bold text-navy-deep">Tautkan akun login ke data guru</h2>
        <p className="mt-1 text-sm text-muted-foreground">Pilih baris data guru (dari Data Guru) dan akun login guru yang bersangkutan. Satu akun hanya dapat tertaut ke satu data guru.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="grid gap-1 text-sm"><span className="font-medium">Data guru</span>
            <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="rounded-lg border px-2 py-2">
              <option value="">— Pilih guru —</option>
              {teacherOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-medium">Akun login (profil)</span>
            <select value={profileId} onChange={(e) => setProfileId(e.target.value)} className="rounded-lg border px-2 py-2">
              <option value="">— Pilih akun —</option>
              {profileOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
          <div className="flex items-end"><Button onClick={() => void linkAccount()} disabled={busy}>{busy ? "Menautkan…" : "Hubungkan akun"}</Button></div>
        </div>
        {msg && <p role="status" className="mt-3 text-sm text-emerald-700">{msg}</p>}
        {linked.length > 0 && (
          <ul className="mt-4 grid gap-2">
            {linked.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-cream px-3 py-2 text-sm">
                <span><strong className="text-navy-deep">{t.name}</strong> <span className="text-muted-foreground">→ akun: {t.accountLabel}</span></span>
                <Button type="button" variant="outline" size="sm" onClick={() => void unlink(t.id)}>Lepaskan tautan</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RefCrud
        table="teacher_classes"
        title="Penugasan mengajar per kelas"
        description="Kelas dan mata pelajaran yang diampu tiap guru. Tersimpan ke Supabase dan dibaca dashboard portal guru."
        orderBy="subject"
        searchKeys={["subject"]}
        fields={fields}
      />
    </>
  );
}
