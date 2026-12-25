-- Visibilitas konten: pengumuman & kalender publik/privat per baris,
-- audiens pengumuman privat, dan minimasi kolom guru untuk anon.
-- Idempotent: aman dijalankan berulang di Supabase SQL Editor.
-- Prasyarat: migrasi sebelumnya (terutama 0005/0006 dan fungsi auth/is_admin).

-- ============================ Pengumuman ============================
alter table public.announcements
  add column if not exists visibility text not null default 'public';
alter table public.announcements
  add column if not exists audience text not null default 'semua';

update public.announcements
set visibility = 'public'
where visibility is null or visibility not in ('public', 'private');

update public.announcements
set audience = 'semua'
where audience is null or audience not in ('semua', 'guru', 'siswa', 'internal');

alter table public.announcements drop constraint if exists announcements_visibility_check;
alter table public.announcements
  add constraint announcements_visibility_check
  check (visibility in ('public', 'private'));

alter table public.announcements drop constraint if exists announcements_audience_check;
alter table public.announcements
  add constraint announcements_audience_check
  check (audience in ('semua', 'guru', 'siswa', 'internal'));

create index if not exists announcements_visibility_idx
  on public.announcements (status, visibility, audience);

alter table public.announcements enable row level security;
drop policy if exists "public read published announcements" on public.announcements;
drop policy if exists "read announcements by visibility" on public.announcements;
create policy "read announcements by visibility" on public.announcements
  for select using (
    status = 'published'
    and (
      visibility = 'public'
      or (
        auth.uid() is not null
        and (
          audience = 'semua'
          or (
            audience = 'guru'
            and (
              public.is_admin()
              or (select role::text from public.profiles where id = auth.uid()) in ('guru', 'wali_kelas', 'kepala_sekolah')
            )
          )
          or (
            audience = 'siswa'
            and (
              public.is_admin()
              or (select role::text from public.profiles where id = auth.uid()) in ('siswa', 'alumni')
            )
          )
          or (
            audience = 'internal'
            and (
              public.is_admin()
              or (select role::text from public.profiles where id = auth.uid()) in ('guru', 'wali_kelas', 'kepala_sekolah', 'siswa', 'alumni')
            )
          )
        )
      )
    )
  );

-- ============================= Kalender =============================
alter table public.calendar_events
  add column if not exists visibility text not null default 'public';

update public.calendar_events
set visibility = 'public'
where visibility is null or visibility not in ('public', 'private');

alter table public.calendar_events drop constraint if exists calendar_events_visibility_check;
alter table public.calendar_events
  add constraint calendar_events_visibility_check
  check (visibility in ('public', 'private'));

create index if not exists calendar_events_visibility_idx
  on public.calendar_events (visibility, date);

alter table public.calendar_events enable row level security;
drop policy if exists "public read calendar_events" on public.calendar_events;
create policy "public read calendar_events" on public.calendar_events
  for select using (visibility = 'public' or public.is_admin());

-- ==================== Guru publik: kolom minimal ====================
-- Anon hanya boleh membaca kolom profesional yang ditampilkan di halaman
-- publik. NIP/NUPTK/email tetap tersedia untuk sesi terautentikasi/admin
-- melalui jalur aplikasi yang sudah ada; lihat audit untuk sisa risikonya.
revoke select on public.teachers from anon;
grant select (id, name, role, subject, photo_url, is_gty, order_idx)
  on public.teachers to anon;
