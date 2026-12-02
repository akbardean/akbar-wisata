-- ============================================================
-- Seed BUS — Perusahaan Otobus (PO) Asli Indonesia (Akbar Wisata)
-- Jalankan SETELAH 0008_bus_data.sql (butuh kolom bus_companies.slug).
-- Idempoten — aman dijalankan berulang.
--
-- Isi:
--   1. Bus dummy lama: nonaktifkan jika sudah pernah dipesan,
--      hapus jika BELUM pernah dipesan
--   2. 7 PO: Sinar Jaya, Rosalia Indah, Harapan Jaya, Haryanto,
--      Gunung Harta, Pahala Kencana, Lorena (nama persis)
--   3. 28 jadwal rute realistis (Jakarta, Bandung, Yogyakarta, Solo,
--      Semarang, Surabaya, Malang, Denpasar) dengan kelas, fasilitas,
--      jam, durasi, jumlah kursi, dan harga Rupiah yang wajar
--
-- Foto armada: image_url diisi NULL — tampilan mengambil foto dari
-- lib/bus-companies.ts (sumber tunggal: /images/bus/<slug>/bus.svg,
-- placeholder sementara yang harus diganti dengan foto asli).
-- ============================================================

-- ========== 1. BUS DUMMY LAMA ==========
-- Bus dummy lama = 6 baris dari supabase/seed.sql (id ...0101 - ...0106).

-- Nonaktifkan yang sudah pernah dipesan (jangan hapus)
UPDATE public.buses b
SET is_active = false
WHERE b.id IN (
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000104',
  '00000000-0000-0000-0000-000000000105',
  '00000000-0000-0000-0000-000000000106'
)
AND EXISTS (
  SELECT 1 FROM public.bookings x
  WHERE x.type = 'bus' AND x.item_id = b.id::text
);

-- Hapus yang belum pernah dipesan
DELETE FROM public.buses b
WHERE b.id IN (
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000104',
  '00000000-0000-0000-0000-000000000105',
  '00000000-0000-0000-0000-000000000106'
)
AND NOT EXISTS (
  SELECT 1 FROM public.bookings x
  WHERE x.type = 'bus' AND x.item_id = b.id::text
);

-- ========== 2. PERUSAHAAN OTOMBUS (PO) ==========
-- Nama persis; upsert berdasarkan nama agar idempoten tanpa bentrok slug.

DO $$
DECLARE
  v_po record;
  v_row record;
  v_first boolean;
BEGIN
  FOR v_po IN
    SELECT * FROM (VALUES
      ('Sinar Jaya', 'sinar-jaya',
       'PO asal Cikarang/Jakarta yang melayani rute Jabodetabek - Jawa - Bali dengan armada ekonomi hingga sleeper.',
       4.7::numeric),
      ('Rosalia Indah', 'rosalia-indah',
       'PO asal Madiun dengan jaringan luas ke Jawa Barat, Tengah, Timur, hingga Bali; terkenal dengan layanan sleeper dan double decker.',
       4.8::numeric),
      ('Harapan Jaya', 'harapan-jaya',
       'PO asal Surabaya yang fokus melayani rute Jawa Timur dan koridor Surabaya - Yogyakarta - Semarang.',
       4.7::numeric),
      ('Haryanto', 'haryanto',
       'PO asal Kediri, Jawa Timur, melayani rute malam Jakarta - Jawa Timur melalui Semarang dan Yogyakarta.',
       4.6::numeric),
      ('Gunung Harta', 'gunung-harta',
       'PO asal Pasuruan, Jawa Timur, dikenal rute Malang - Jakarta dan koneksi ke Bali dengan armada eksekutif.',
       4.5::numeric),
      ('Pahala Kencana', 'pahala-kencana',
       'PO asal Jakarta/Bekasi legendaris untuk rute jauh Jakarta - Jawa - Bali dengan kelas sleeper dan super executive.',
       4.6::numeric),
      ('Lorena', 'lorena',
       'PO asal Cikarang yang melayani koridor Jakarta - Jawa Tengah - Jawa Timur - Bali dengan armada eksekutif dan sleeper.',
       4.7::numeric)
    ) AS t(name, slug, description, rating)
  LOOP
    v_first := true;
    FOR v_row IN
      SELECT id FROM public.bus_companies
      WHERE btrim(name) = btrim(v_po.name)
      ORDER BY (slug = v_po.slug) DESC, created_at, id
    LOOP
      IF v_first THEN
        UPDATE public.bus_companies
        SET slug = v_po.slug,
            description = v_po.description,
            rating = v_po.rating,
            is_active = true
        WHERE id = v_row.id;
        v_first := false;
      END IF;
    END LOOP;

    IF v_first THEN
      INSERT INTO public.bus_companies (name, slug, description, rating)
      VALUES (btrim(v_po.name), v_po.slug, v_po.description, v_po.rating);
    END IF;
  END LOOP;
END $$;

-- ========== 3. JADWAL BUS (28 RUTE) ==========
-- id tetap 00000000-0000-0000-0000-000000000501 ... 0528
-- image_url sengaja NULL (foto dari lib/bus-companies.ts) dan TIDAK ikut
-- di-update saat re-run agar foto yang diunggah admin tidak hilang.

INSERT INTO public.buses (
  id, name, class, origin, destination,
  departure_time, arrival_time, price, total_seats,
  image_url, company_id, facilities, is_active
)
SELECT
  v.id,
  v.name,
  v.class,
  v.origin,
  v.destination,
  v.departure::time,
  v.arrival::time,
  v.price::integer,
  v.seats::integer,
  NULL::text,
  c.id,
  v.facilities::text[],
  true
FROM (VALUES
  -- Sinar Jaya
  ('00000000-0000-0000-0000-000000000501'::uuid, 'Sinar Jaya Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '07:00', '14:30', 350000, 40, 'sinar-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000502'::uuid, 'Sinar Jaya Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '08:30', '14:00', 250000, 43, 'sinar-jaya', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000503'::uuid, 'Sinar Jaya Ekonomi', 'Ekonomi', 'Jakarta', 'Bandung', '06:00', '09:15', 110000, 52, 'sinar-jaya', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  ('00000000-0000-0000-0000-000000000504'::uuid, 'Sinar Jaya Sleeper', 'Sleeper', 'Jakarta', 'Surabaya', '20:00', '06:30', 550000, 28, 'sinar-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','Kasur']::text[]),
  -- Rosalia Indah
  ('00000000-0000-0000-0000-000000000505'::uuid, 'Rosalia Indah Super Executive', 'Super Executive', 'Jakarta', 'Surabaya', '21:00', '07:00', 600000, 30, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000506'::uuid, 'Rosalia Indah Sleeper', 'Sleeper', 'Jakarta', 'Yogyakarta', '20:30', '05:30', 500000, 26, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000507'::uuid, 'Rosalia Indah Eksekutif', 'Eksekutif', 'Jakarta', 'Malang', '19:30', '06:30', 550000, 36, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000508'::uuid, 'Rosalia Indah Bisnis', 'Bisnis', 'Jakarta', 'Bandung', '09:00', '12:00', 150000, 43, 'rosalia-indah', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  -- Harapan Jaya (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000509'::uuid, 'Harapan Jaya Eksekutif', 'Eksekutif', 'Surabaya', 'Yogyakarta', '21:00', '03:30', 330000, 36, 'harapan-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000510'::uuid, 'Harapan Jaya Bisnis', 'Bisnis', 'Surabaya', 'Malang', '17:00', '19:30', 150000, 43, 'harapan-jaya', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000511'::uuid, 'Harapan Jaya Eksekutif', 'Eksekutif', 'Surabaya', 'Semarang', '20:00', '02:30', 300000, 36, 'harapan-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000512'::uuid, 'Harapan Jaya Ekonomi', 'Ekonomi', 'Surabaya', 'Malang', '06:30', '09:00', 120000, 50, 'harapan-jaya', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  -- Haryanto (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000513'::uuid, 'Haryanto Eksekutif', 'Eksekutif', 'Jakarta', 'Surabaya', '19:00', '05:30', 500000, 36, 'haryanto', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000514'::uuid, 'Haryanto Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '20:00', '02:30', 260000, 43, 'haryanto', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000515'::uuid, 'Haryanto Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '19:30', '03:00', 330000, 36, 'haryanto', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000516'::uuid, 'Haryanto Ekonomi', 'Ekonomi', 'Surabaya', 'Malang', '08:00', '11:00', 120000, 50, 'haryanto', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  -- Gunung Harta (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000517'::uuid, 'Gunung Harta Eksekutif', 'Eksekutif', 'Malang', 'Jakarta', '18:00', '06:00', 500000, 36, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000518'::uuid, 'Gunung Harta Bisnis', 'Bisnis', 'Malang', 'Yogyakarta', '20:00', '03:00', 300000, 40, 'gunung-harta', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000519'::uuid, 'Gunung Harta Super Executive', 'Super Executive', 'Surabaya', 'Jakarta', '20:00', '07:00', 650000, 30, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000520'::uuid, 'Gunung Harta Eksekutif', 'Eksekutif', 'Malang', 'Denpasar', '22:00', '09:00', 450000, 36, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  -- Pahala Kencana
  ('00000000-0000-0000-0000-000000000521'::uuid, 'Pahala Kencana Sleeper', 'Sleeper', 'Jakarta', 'Denpasar', '07:00', '08:00', 900000, 24, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000522'::uuid, 'Pahala Kencana Super Executive', 'Super Executive', 'Jakarta', 'Yogyakarta', '20:00', '04:00', 480000, 30, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000523'::uuid, 'Pahala Kencana Eksekutif', 'Eksekutif', 'Jakarta', 'Semarang', '21:00', '03:00', 300000, 36, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000524'::uuid, 'Pahala Kencana Eksekutif', 'Eksekutif', 'Jakarta', 'Solo', '20:30', '04:00', 400000, 36, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  -- Lorena
  ('00000000-0000-0000-0000-000000000525'::uuid, 'Lorena Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '07:00', '14:30', 380000, 36, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000526'::uuid, 'Lorena Sleeper', 'Sleeper', 'Jakarta', 'Surabaya', '20:00', '06:00', 650000, 26, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000527'::uuid, 'Lorena Eksekutif', 'Eksekutif', 'Jakarta', 'Denpasar', '08:00', '09:00', 850000, 36, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000528'::uuid, 'Lorena Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '19:30', '01:30', 250000, 43, 'lorena', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[])
) AS v(id, name, class, origin, destination, departure, arrival, price, seats, po_slug, facilities)
JOIN public.bus_companies c ON c.slug = v.po_slug
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  class = EXCLUDED.class,
  origin = EXCLUDED.origin,
  destination = EXCLUDED.destination,
  departure_time = EXCLUDED.departure_time,
  arrival_time = EXCLUDED.arrival_time,
  price = EXCLUDED.price,
  total_seats = EXCLUDED.total_seats,
  company_id = EXCLUDED.company_id,
  facilities = EXCLUDED.facilities,
  is_active = true;
