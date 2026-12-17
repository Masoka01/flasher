-- Jalankan di Supabase Dashboard > SQL Editor

create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;
create policy "admin lihat dirinya" on public.admins for select using (user_id = auth.uid());

create function public.is_admin() returns boolean
language sql security definer set search_path = public stable as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.firmware (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  target text not null check (target in ('esp32c3','bluepill')),
  version text not null,
  flash_address text not null,
  file_path text not null,
  size_bytes int not null,
  sha256 text not null,
  created_at timestamptz not null default now()
);
alter table public.firmware enable row level security;
create policy "semua boleh lihat" on public.firmware for select using (true);
create policy "admin tambah" on public.firmware for insert with check (public.is_admin());
create policy "admin ubah"   on public.firmware for update using (public.is_admin());
create policy "admin hapus"  on public.firmware for delete using (public.is_admin());

-- Bucket publik (baca bebas), batas 5 MB
insert into storage.buckets (id, name, public, file_size_limit)
values ('firmware','firmware', true, 5242880) on conflict (id) do nothing;

create policy "firmware dibaca semua" on storage.objects for select using (bucket_id = 'firmware');
create policy "admin upload"  on storage.objects for insert with check (bucket_id = 'firmware' and public.is_admin());
create policy "admin hapus file" on storage.objects for delete using (bucket_id = 'firmware' and public.is_admin());

-- Setelah bikin user admin (Authentication > Users), daftarkan:
-- insert into public.admins (user_id) values ('UUID-USER-ADMIN');
