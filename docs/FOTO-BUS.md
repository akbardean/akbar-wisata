# Foto Armada Bus

Dokumen ini menjelaskan file foto armada PO yang dipakai halaman Bus Akbar
Wisata, cara menyiapkannya, dan cara mengisi kredit yang benar.

## Ringkasan perilaku

1. Halaman bus memakai urutan sumber foto berikut:
   1. Foto jadwal yang diunggah admin lewat `/admin/bus` (kolom `buses.image_url`).
   2. Foto PO yang diunggah admin (kolom `bus_companies.photos`).
   3. File statis di `public/images/bus/<slug>/`.
   4. Kartu fallback warna khas PO + inisial + ikon bus.
2. File statis hanya ditampilkan bila benar-benar ada. Pengecekan dilakukan di
   server (`lib/data/catalog.ts`), jadi tidak ada request gambar yang gagal.
3. Jangan pernah menaruh URL gambar pihak lain langsung di kode (hotlink).
   Unduh, simpan ke folder PO, lalu optimalkan.
4. Tidak ada tulisan "foto sementara" atau "ganti dengan foto armada asli".
   Bila foto belum tersedia, kartu fallback PO tampil sebagai tampilan final
   yang rapi.

## Spesifikasi file

- Ukuran: **1200 x 800 piksel** (rasio 3:2), orientasi landscape.
- Format: **JPG** atau **WebP**.
- Ukuran maksimum: **300 KB** per file.
- Warna: sRGB, tanpa bingkai, tanpa watermark yang menutupi armada.
- Komposisi: seluruh bodi bus terlihat, tidak terpotong, pencahayaan wajar.
- Nama file: `bus-1.jpg` (wajib bila menyediakan foto), `bus-2.jpg`,
  `bus-3.jpg` (opsional). Gunakan `.webp` bila memilih format WebP, dan
  sesuaikan nama di `lib/bus-companies.ts`.

## Daftar file per PO

Simpan di `public/images/bus/<slug>/`.

| PO | Slug / folder | Wajib | Opsional |
| --- | --- | --- | --- |
| Sinar Jaya | `sinar-jaya` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Rosalia Indah | `rosalia-indah` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Harapan Jaya | `harapan-jaya` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Haryanto | `haryanto` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Gunung Harta | `gunung-harta` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Pahala Kencana | `pahala-kencana` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |
| Lorena | `lorena` | `bus-1.jpg` | `bus-2.jpg`, `bus-3.jpg` |

Contoh struktur akhir:

```
public/images/bus/sinar-jaya/bus-1.jpg
public/images/bus/sinar-jaya/bus-2.jpg
public/images/bus/sinar-jaya/bus-3.jpg
public/images/bus/rosalia-indah/bus-1.jpg
...
```

File `bus.svg` lama boleh dibiarkan, tetapi tidak dipakai lagi oleh kode baru.

## Sumber foto yang aman

Gunakan hanya sumber yang jelas lisensinya:

- **Dokumentasi sendiri / milik PO** dengan izin tertulis.
- **Wikimedia Commons** — cek lisensi per file (CC BY, CC BY-SA, CC0, public
  domain). Wajib cantumkan atribusi bila lisensinya mengharuskan.
- **Unsplash / Pexels** — gratis dipakai, tetapi tetap simpan tautan sumber
  sebagai bukti.
- **Press kit resmi PO** — hanya bila izin penggunaan publik jelas.

Hindari:

- Mengambil foto dari Google Images, media sosial, atau situs agen lain tanpa
  izin.
- Menggunakan foto yang menampilkan watermark besar atau nomor polisi sensitif.
- Menaruh tautan gambar langsung ke situs sumber.

## Mengisi kredit dan lisensi

Edit `lib/bus-companies.ts`. Contoh:

```ts
{
  src: "/images/bus/sinar-jaya/bus-1.jpg",
  alt: "Armada PO Sinar Jaya",
  credit: "Nama Fotografer / Wikimedia Commons",
  license: "CC BY-SA 4.0",
}
```

Kredit kecil otomatis tampil di bawah galeri halaman detail bus. Bila tidak ada
kredit, bagian tersebut tidak ditampilkan.

## Cara mengoptimalkan gambar

Contoh dengan ImageMagick:

```bash
magick input.jpg -resize 1200x800^ -gravity center -extent 1200x800 \
  -strip -quality 82 bus-1.jpg
```

Pastikan hasil akhir tetap di bawah 300 KB. Untuk WebP:

```bash
magick input.jpg -resize 1200x800^ -gravity center -extent 1200x800 \
  -strip -quality 80 bus-1.webp
```

## Alternatif: unggah lewat admin

Admin dapat mengunggah foto tanpa menyentuh kode:

- `/admin/bus` → **Tambah/Ubah PO** → unggah hingga 3 foto armada PO.
- `/admin/bus` → **Tambah/Ubah Jadwal Bus** → unggah foto khusus jadwal.

Batas unggah: JPG/PNG/WebP, maksimum 2 MB per file, disimpan di bucket
`admin-uploads`. Foto jadwal selalu diprioritaskan di atas foto PO dan foto
statis.

## Checklist sebelum rilis

- [ ] Semua file bernama `bus-1.jpg` (atau `.webp`) ada di folder slug yang benar.
- [ ] Ukuran 1200 x 800 dan di bawah 300 KB.
- [ ] Alt text deskriptif dan tidak menyebut "foto sementara".
- [ ] Kredit/lisensi diisi untuk foto pihak ketiga.
- [ ] Halaman `/bus` dan `/bus/[id]` dicek di Incognito.
