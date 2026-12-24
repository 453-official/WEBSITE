-- Cermin baca-saja data siswa dari SiKANDA (sumber kebenaran), diisi HANYA oleh
-- endpoint POST /api/portal/sync-siswa memakai service key server-side setelah
-- memeriksa header x-sync-secret terhadap env server SYNC_SECRET (nilai rahasia
-- tidak pernah disimpan di database maupun repo).
--
-- Hanya kolom payload v1 yang disimpan: sourceId, nisn, nis, fullName,
-- className, status, graduationYear, mutations, achievements, updatedAt.
-- Data pribadi lain (NIK, KK, alamat, kontak, orang tua, nilai, dsb.) tidak
-- diterima endpoint dan tidak mempunyai kolom di sini.
--
-- Kunci sinkron: sync_key = source_id bila ada, selain itu 'nisn:<nisn>'.
-- source_updated_at adalah updatedAt dari SiKANDA (penentu versi terakhir
-- menang); synced_at adalah waktu baris terakhir diterima/ditulis portal.

create table if not exists public.portal_student_mirror (
  sync_key text primary key,
  source_id text,
  nisn text,
  nis text,
  full_name text not null default '',
  class_name text,
  status text not null default 'nonaktif' check (status in ('aktif', 'alumni', 'nonaktif')),
  graduation_year text,
  mutations jsonb not null default '[]'::jsonb,
  achievements jsonb not null default '[]'::jsonb,
  source_updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists portal_student_mirror_nisn_idx on public.portal_student_mirror (nisn);
create index if not exists portal_student_mirror_status_idx on public.portal_student_mirror (status);
create index if not exists portal_student_mirror_class_idx on public.portal_student_mirror (class_name);

alter table public.portal_student_mirror enable row level security;

-- Cermin baca-saja untuk admin: hanya SELECT lewat sesi admin.
-- Tidak ada policy INSERT/UPDATE/DELETE untuk anon/authenticated; penulisan
-- sinkron berjalan dengan service key (melewati RLS) di server saja.
drop policy if exists "admins read portal student mirror" on public.portal_student_mirror;
create policy "admins read portal student mirror" on public.portal_student_mirror
  for select using (public.is_admin());
