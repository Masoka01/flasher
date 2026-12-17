# Web Flasher (ESP32-C3 + STM32 Blue Pill) + Supabase

## Setup
1. Buat project di supabase.com.
2. SQL Editor: jalankan isi `supabase/schema.sql` (tabel, bucket `firmware`, RLS).
3. Authentication > Users > Add user (email + password) untuk admin.
   Authentication > Sign In / Providers > matikan "Allow new users to sign up".
4. Daftarkan admin: `insert into public.admins (user_id) values ('UUID-USER');`
5. Salin `.env.example` ke `.env.local`, isi URL dan anon key (Project Settings > API).
6. `npm install && npm run dev`
   - `/` flasher, `/admin` upload dan hapus firmware.

## Catatan
- Anon key aman dipublikasi: akses dibatasi RLS. Jangan pernah pakai service_role key di frontend.
- Deploy ke Vercel: isi dua env var yang sama di dashboard.
