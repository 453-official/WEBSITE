-- Fasilitas sekolah yang dapat dikelola administrator (halaman publik /profil/fasilitas).
-- Aditif: tabel mulai kosong; pengelola mengisi lewat /admin/fasilitas.
-- Halaman publik menampilkan status published saja, plus empty state jujur bila belum ada data.

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null default 'Umum',
  photo_url text,
  capacity text,
  order_idx int not null default 0,
  status text not null default 'published' check (status in ('draft', 'scheduled', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.facilities enable row level security;

drop policy if exists "public read published facilities" on public.facilities;
create policy "public read published facilities" on public.facilities
  for select using (status = 'published');

drop policy if exists "editors manage facilities" on public.facilities;
create policy "editors manage facilities" on public.facilities
  for all using (public.is_admin()) with check (public.is_admin());
