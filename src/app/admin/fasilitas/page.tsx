"use client";

import { AdminPageHeader, AdminCrud } from "@/components/admin/admin-kit";
import { MOCK_FACILITIES } from "@/lib/data/content";
import { facilityAdapter } from "@/lib/services/content-adapters";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Facility } from "@/types";

const EMPTY: Facility = {
  id: "", name: "", description: "", category: "Umum", photo: "",
  capacity: "", status: "draft", orderIdx: 0,
};

export default function Page() {
  return (<><AdminPageHeader title="Fasilitas sekolah" description="Kelola sarana dan prasarana yang tampil di halaman Fasilitas situs. Tersimpan ke Supabase." />
    <AdminCrud<Facility & Record<string, unknown>> config={{ storageKey: "admin.fasilitas", seed: MOCK_FACILITIES as (Facility & Record<string, unknown>)[], titleField: "name", addLabel: "Fasilitas", hasStatus: true, newItem: () => ({ ...EMPTY }), searchKeys: ["name", "category", "description"],
      adapter: isSupabaseConfigured() ? (facilityAdapter as unknown as import("@/components/admin/admin-kit").CrudAdapter<Facility & Record<string, unknown>>) : undefined,
      columns: [{ key: "name", label: "Nama" }, { key: "category", label: "Kategori" }, { key: "capacity", label: "Kapasitas", render: (v) => (v ? String(v) : "—") }],
      fields: [
        { key: "name", label: "Nama fasilitas", required: true, placeholder: "cth: Perpustakaan" },
        { key: "category", label: "Kategori", placeholder: "Akademik / Olahraga / Kesehatan / Umum" },
        { key: "description", label: "Deskripsi", type: "textarea", required: true },
        { key: "photo", label: "URL foto", type: "url", placeholder: "https://… (kosong = gambar bawaan)" },
        { key: "capacity", label: "Kapasitas", placeholder: "cth: 120 kursi" },
        { key: "orderIdx", label: "Urutan tampil", type: "number" },
      ] }} /></>);
}
