# Akbar Wisata

Aplikasi web pemesanan tiket bus, kamar hotel, dan paket tour wisata berbasis Next.js 16 App Router, TypeScript, Tailwind CSS v4, dan Supabase.

## Fitur
- Beranda dengan pencarian & rekomendasi paket tour
- Halaman Bus (list + detail)
- Halaman Hotel (list + detail + pilihan kamar)
- Halaman Paket Tour (list + detail)
- Alur pemesanan untuk bus, hotel, dan tour (dilindungi login)
- Riwayat pesanan & pembatalan (status pending)
- Profil pengguna + ganti password + upload foto
- Pusat bantuan (CS)
- Dummy data fallback bila Supabase belum dikonfigurasi

## Teknologi
- Next.js 16.4.1 (App Router, Cache Components, Proxy.ts)
- React 19
- TypeScript
- Tailwind CSS v4 + Turbopack
- Supabase (Auth + Database + Storage)
- React Hook Form + Zod
- lucide-react + clsx + tailwind-merge

## Konfigurasi Environment
Salin `.env.example` ke `.env.local` lalu isi variabel berikut:
```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_USE_DUMMY_DATA=false
```
- Bila ingin mencoba tanpa Supabase, set `NEXT_PUBLIC_USE_DUMMY_DATA=true` (akan menggunakan data dummy).
- Tanpa konfigurasi Supabase & dummy off, beberapa halaman akan menampilkan empty/error state sesuai aturan.

## Database
1. Buka Supabase Dashboard → SQL Editor
2. Jalankan `supabase/migrations/0001_schema.sql`
3. Jalankan `supabase/seed.sql` (opsional untuk data awal)

Bucket `avatars` pada Supabase Storage perlu dibuat (public) untuk upload foto profil.

## Development
```bash
npm install
npm run dev
```

## Build & Validasi
```bash
npx tsc --noEmit
npm run build
```

## Struktur Kunci
- `app/` - Halaman App Router
- `components/` - Komponen UI & fitur
- `lib/` - Utilitas, Supabase clients, data, actions, validations
- `types/` - Tipe TypeScript
- `proxy.ts` - Proxy/route protection (Next 16)
- `supabase/` - Migrasi & seed

## Catatan Next 16
- `proxy.ts` menggantikan `middleware.ts`
- `params`, `searchParams`, `cookies()`, `headers()` bersifat async
- Data publik menggunakan `'use cache'` + `cacheLife`/`cacheTag`
- Data dinamis (auth) dibungkus `<Suspense>`
- `revalidateTag(tag, 'max')` & `updateTag(tag)` digunakan sesuai kebutuhan
- Filter katalog dilakukan di client untuk UX instan
