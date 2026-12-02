# -*- coding: utf-8 -*-
"""
Generator Laporan PjBL — Website "Akbar Wisata".

Jalankan dari root repo:
    python laporan/build_report.py

Output:
    laporan/Laporan-PjBL-Akbar-Wisata.docx
"""

from __future__ import annotations

import os
from datetime import datetime

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from _lib import (
    CONTENT_WIDTH_CM,
    TocField,
    add_gambar,
    add_kotak_placeholder,
    add_table,
    bullets,
    caption_gambar,
    clear_footer,
    new_section,
    numbered,
    para,
    run_font,
    set_footer_page_number,
    set_page_numbering,
    setup_document,
    setup_page,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "laporan", "Laporan-PjBL-Akbar-Wisata.docx")
ASSETS = os.path.join(ROOT, "laporan", "assets")
DIAGRAM = os.path.join(ROOT, "laporan", "diagram")


def p(doc, text, **kw):
    return para(doc, text, **kw)


def h1(doc, text):
    return doc.add_paragraph(text.upper(), style="Heading 1")


def h2(doc, text):
    return doc.add_paragraph(text, style="Heading 2")


def h3(doc, text):
    return doc.add_paragraph(text, style="Heading 3")


def front_title(doc, text):
    p = doc.add_paragraph(text.upper(), style="JudulDepan")
    p.paragraph_format.page_break_before = False
    return p


def center(doc, text, bold=False, size=12, space_after=0, caps=False):
    pg = doc.add_paragraph()
    pg.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pg.paragraph_format.line_spacing = 1.5
    pg.paragraph_format.space_after = Pt(space_after)
    r = pg.add_run(text.upper() if caps else text)
    run_font(r, size=size, bold=bold)
    return pg


def blank(doc, lines=1):
    for _ in range(lines):
        pg = doc.add_paragraph()
        pg.paragraph_format.space_after = Pt(0)
        pg.paragraph_format.line_spacing = 1.5


def build_cover(doc):
    sec = doc.sections[0]
    setup_page(sec)
    clear_footer(sec)

    blank(doc, 1)
    center(doc, "LAPORAN PROJECT BASED LEARNING", bold=True, caps=True)
    center(doc, "WEBSITE TOUR AND TRAVEL – AKBAR WISATA", bold=True, caps=True)
    center(doc, "KONSENTRASI KEAHLIAN REKAYASA PERANGKAT LUNAK", bold=True, caps=True)
    center(doc, "SEMESTER GANJIL 2026/2027", bold=True, caps=True, space_after=18)

    logo = os.path.join(ASSETS, "logo-smkn4.png")
    if os.path.exists(logo):
        pg = doc.add_paragraph()
        pg.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pg.paragraph_format.space_after = Pt(18)
        pg.add_run().add_picture(logo, width=Cm(5.0))
    else:
        add_kotak_placeholder(doc, "[PLACEHOLDER LOGO SEKOLAH]\nUnggah: laporan/assets/logo-smkn4.png", height_cm=5)
        blank(doc, 1)

    center(doc, "PENYUSUN:", bold=True)
    center(doc, "[NAMA LENGKAP]", bold=True)
    center(doc, "NIS [NIS]", space_after=12)
    center(doc, "PEMBIMBING:", bold=True)
    center(doc, "[NAMA PEMBIMBING]", bold=True, space_after=24)

    center(doc, "SMK NEGERI 4 KOTA MALANG", bold=True, caps=True)
    center(doc, "Jalan Tanimbar Nomor 22 Malang, Jawa Timur 65117")
    center(doc, "Telepon (0341) 353798")
    center(doc, "Laman www.smkn4malang.sch.id")


def build_kata_pengantar(doc):
    front_title(doc, "KATA PENGANTAR")
    p(doc, "Puji syukur penulis panjatkan ke hadirat Tuhan Yang Maha Esa karena atas rahmat dan karunia-Nya penulis dapat menyelesaikan Laporan *Project Based Learning* (PjBL) yang berjudul “Website Tour and Travel – Akbar Wisata”. Laporan ini disusun sebagai bentuk pertanggungjawaban atas proses pembelajaran dan pengembangan proyek pada Konsentrasi Keahlian Rekayasa Perangkat Lunak semester ganjil tahun ajaran 2026/2027.")
    p(doc, "Proyek Akbar Wisata dikembangkan sebagai aplikasi web pemesanan layanan perjalanan yang mencakup tiket bus, kamar hotel, dan paket wisata. Selama pengerjaan proyek, penulis mempelajari proses analisis kebutuhan, perancangan basis data, implementasi antarmuka, pengembangan fitur pemesanan dan pembayaran, hingga pengujian aplikasi. Proses ini memberikan pengalaman belajar yang bermakna, terutama dalam menerapkan konsep pengembangan web secara terstruktur dan bertanggung jawab.")
    p(doc, "Penulis menyampaikan terima kasih kepada guru-guru SMK Negeri 4 Malang, khususnya guru jurusan Rekayasa Perangkat Lunak dan guru pembimbing, atas bimbingan, arahan, serta dukungan yang diberikan selama proses pembelajaran dan penyusunan laporan ini.")
    p(doc, "Penulis menyadari bahwa laporan ini masih memiliki keterbatasan. Oleh karena itu, penulis mengharapkan kritik dan saran yang membangun demi penyempurnaan laporan maupun pengembangan proyek di masa mendatang. Semoga laporan ini dapat memberikan manfaat bagi pembaca.")
    blank(doc, 2)
    # tanggal kanan
    pg = doc.add_paragraph()
    pg.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    pg.paragraph_format.line_spacing = 1.5
    r = pg.add_run("Malang, [tanggal bulan tahun]")
    run_font(r)
    blank(doc, 3)
    pg = doc.add_paragraph()
    pg.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = pg.add_run("[NAMA LENGKAP]")
    run_font(r, bold=True)


def build_toc_pages(doc):
    # Daftar Isi
    front_title(doc, "DAFTAR ISI")
    toc = TocField(r' TOC \o "1-3" \h \z \u ')
    # Minimal entries; Word akan memperbarui saat dibuka
    toc.add(1, "KATA PENGANTAR", "ii")
    toc.add(1, "DAFTAR ISI", "iii")
    toc.add(1, "DAFTAR TABEL", "iv")
    toc.add(1, "DAFTAR GAMBAR", "v")
    toc.add(1, "DAFTAR LAMPIRAN", "vi")
    for bab, judul, pgno in [
        ("1", "BAB 1  PENDAHULUAN", "1"), ("2", "BAB 2  KAJIAN PUSTAKA", "3"),
        ("3", "BAB 3  PROSES KERJA", "6"), ("4", "BAB 4  HASIL PERANCANGAN", "10"),
        ("5", "BAB 5  HASIL PROYEK", "28"), ("6", "BAB 6  PENUTUP", "40"),
    ]:
        toc.add(1, judul, pgno)
    toc.add(1, "DAFTAR RUJUKAN", "42")
    toc.add(1, "LAMPIRAN", "43")
    toc.add(1, "PROFIL PENULIS", "50")
    toc.render(doc)

    front_title(doc, "DAFTAR TABEL")
    tot = TocField(r' TOC \h \z \c "Tabel" ')
    for i, t in enumerate([
        "Jadwal Pelaksanaan Proyek", "Business Model Canvas Akbar Wisata",
        "Kebutuhan Fungsional Sistem", "Kebutuhan Non Fungsional Sistem",
        "Pengujian Fungsional Sistem", "Ringkasan Struktur Tabel Basis Data",
        "Daftar Nama Variabel Lingkungan", "Biodata Penulis",
    ], 1):
        tot.add(1, f"Tabel {i}  {t}", "")
    tot.render(doc)

    front_title(doc, "DAFTAR GAMBAR")
    tog = TocField(r' TOC \h \z \c "Gambar" ')
    for i, t in enumerate([
        "Use Case Diagram Akbar Wisata", "Activity Diagram Login dan Verifikasi",
        "Activity Diagram Pemesanan dan Pembayaran", "Activity Diagram Admin Mengelola Pesanan",
        "Entity Relationship Diagram", "Wireframe Halaman Utama Akbar Wisata (Placeholder)",
        "Tampilan Halaman Beranda", "Tampilan Halaman Bus", "Tampilan Halaman Detail Bus",
        "Tampilan Halaman Hotel", "Tampilan Halaman Paket Tour", "Tampilan Form Pemesanan",
        "Tampilan Verifikasi Telepon", "Tampilan Halaman Pembayaran", "Tampilan Riwayat Pesanan",
        "Tampilan Halaman Profil", "Tampilan Pusat Bantuan", "Tampilan Dashboard Admin",
        "Dokumentasi analisis kebutuhan", "Dokumentasi pengembangan aplikasi",
        "Dokumentasi pengujian/presentasi",
    ], 1):
        tog.add(1, f"Gambar {i}  {t}", "")
    tog.render(doc)

    front_title(doc, "DAFTAR LAMPIRAN")
    tol = TocField(r' TOC \h \z \t "Lampiran,1" ')
    tol.add(1, "Lampiran 1  Struktur Tabel Basis Data Lengkap", "")
    tol.add(1, "Lampiran 2  Potongan Kode Penting", "")
    tol.add(1, "Lampiran 3  Daftar Variabel Lingkungan", "")
    tol.add(1, "Lampiran 4  Dokumentasi Kegiatan", "")
    tol.render(doc)


def build_bab1(doc):
    h1(doc, 'BAB 1\nPENDAHULUAN')
    h2(doc, '1.1  Latar Belakang')
    p(doc, 'Perkembangan teknologi informasi telah mengubah cara masyarakat merencanakan dan memesan layanan perjalanan. Calon pelanggan kini mengharapkan informasi jadwal, harga, ketersediaan, dan proses pemesanan dapat diakses secara cepat melalui perangkat digital. Kondisi ini mendorong pelaku usaha perjalanan untuk menyediakan layanan daring yang tidak hanya informatif, tetapi juga mampu menangani proses pemesanan secara terstruktur.')
    p(doc, 'Dalam praktik pemesanan manual, informasi layanan sering tersebar melalui percakapan, catatan terpisah, atau konfirmasi yang belum terdokumentasi dengan baik. Hal tersebut dapat menimbulkan kendala, seperti keterlambatan konfirmasi, ketidakjelasan ketersediaan kursi atau kamar, kesalahan pencatatan data pemesan, serta kesulitan pelacakan riwayat transaksi. Oleh karena itu, diperlukan sistem yang mampu mengelola katalog layanan, pemesanan, pembayaran, dan pemantauan status pesanan dalam satu alur yang terdokumentasi.')
    p(doc, 'Website "Akbar Wisata" dikembangkan sebagai solusi aplikasi web pemesanan perjalanan yang mencakup tiket bus, kamar hotel, dan paket wisata. Aplikasi ini menyediakan katalog layanan, formulir pemesanan, verifikasi nomor telepon, integrasi pembayaran Midtrans pada mode *sandbox*, riwayat pesanan, serta dasbor admin untuk pengelolaan data operasional. Melalui proyek ini, penulis menerapkan pembelajaran berbasis proyek untuk merancang, mengembangkan, dan mendokumentasikan aplikasi web sesuai kebutuhan yang teridentifikasi.')

    h2(doc, '1.2  Tujuan')
    p(doc, 'Tujuan penyusunan proyek dan laporan ini adalah sebagai berikut:')
    numbered(doc, [
        'Merancang dan mengembangkan website Akbar Wisata sebagai media informasi dan pemesanan layanan tiket bus, kamar hotel, dan paket wisata.',
        'Menerapkan alur pemesanan daring yang mencakup autentikasi pengguna, verifikasi nomor telepon, pemilihan layanan, penggunaan kode promo, persetujuan syarat dan ketentuan, serta pembayaran.',
        'Menyediakan dasbor admin untuk mengelola data katalog, pesanan, pengguna, diskon, pesan pelanggan, ulasan, pendapatan, dan log keamanan.',
        'Menerapkan prinsip dasar keamanan aplikasi web, seperti validasi input, pengendalian akses berbasis peran, *Row Level Security* pada basis data, serta penanganan rahasia aplikasi melalui variabel lingkungan.',
        'Mendokumentasikan proses perancangan, implementasi, pengujian, keterbatasan, dan rencana pengembangan aplikasi secara sistematis.',
    ])

    h2(doc, '1.3  Manfaat')
    h3(doc, '1.3.1  Bagi Pelanggan')
    numbered(doc, [
        'Pelanggan dapat melihat informasi layanan bus, hotel, dan paket wisata secara lebih terstruktur.',
        'Pelanggan dapat melakukan pemesanan secara daring setelah masuk dan memverifikasi nomor telepon.',
        'Pelanggan dapat memantau status pesanan, riwayat transaksi, dan informasi pembayaran melalui satu akun.',
    ])
    h3(doc, '1.3.2  Bagi Administrator')
    numbered(doc, [
        'Administrator dapat mengelola data katalog, pengguna, pesanan, diskon, ulasan, dan pesan pelanggan melalui dasbor admin.',
        'Administrator dapat memantau ringkasan pendapatan dan menelusuri transaksi berdasarkan periode tertentu.',
        'Administrator dapat meninjau log keamanan aplikasi untuk kebutuhan pemantauan dan audit aktivitas penting.',
    ])


def build_bab2(doc):
    h1(doc, 'BAB 2\nKAJIAN PUSTAKA')
    h2(doc, '2.1  Website')
    p(doc, 'Website adalah kumpulan halaman informasi yang dapat diakses melalui jaringan internet menggunakan peramban web. Dalam konteks aplikasi bisnis, website tidak hanya berfungsi sebagai media penyampaian informasi, tetapi juga sebagai sarana interaksi, transaksi, dan pengelolaan data. Website Akbar Wisata dikembangkan sebagai aplikasi web dinamis yang menampilkan data katalog, menerima input pengguna, memproses pemesanan, dan menyimpan transaksi ke basis data.')

    h2(doc, '2.2  Tour and Travel dan Akbar Wisata')
    p(doc, 'Usaha *tour and travel* bergerak di bidang pelayanan perjalanan, seperti penyediaan tiket transportasi, akomodasi, dan paket wisata. Akbar Wisata dalam proyek ini dimodelkan sebagai layanan perjalanan daring yang memungkinkan pengguna menelusuri layanan bus, hotel, dan paket tour. Fitur yang dikembangkan mencakup pencarian dan penyaringan data, detail layanan, pemesanan, pembayaran, riwayat pesanan, ulasan, serta layanan bantuan pelanggan.')

    h2(doc, '2.3  Framework Next.js')
    p(doc, '*Next.js* adalah *framework* React untuk membangun aplikasi web modern. Pada proyek ini digunakan Next.js versi 16.4.6 dengan *App Router*. Pendekatan ini memungkinkan pengorganisasian halaman, *layout*, *server component*, *client component*, *Route Handler*, dan *Server Action* dalam satu struktur proyek. Pemanfaatan fitur Next.js membantu pemisahan antara tampilan, logika server, dan akses data, sehingga alur pengembangan aplikasi menjadi lebih terarah.')

    h2(doc, '2.4  Supabase dan PostgreSQL')
    p(doc, '*Supabase* digunakan sebagai layanan *backend* yang menyediakan basis data *PostgreSQL*, autentikasi, penyimpanan berkas, dan antarmuka akses data. *PostgreSQL* merupakan sistem manajemen basis data relasional yang mendukung relasi antartabel, batasan integritas, fungsi, pemicu, dan kebijakan keamanan tingkat baris (*Row Level Security*/RLS). Pada proyek Akbar Wisata, Supabase digunakan untuk menyimpan data pengguna, katalog, pemesanan, pembayaran, OTP, pesan pelanggan, ulasan, serta log keamanan. RLS diterapkan untuk membatasi akses data sesuai kepemilikan dan peran pengguna.')

    h2(doc, '2.5  UI/UX dan Tailwind CSS')
    p(doc, '*User Interface* (UI) berkaitan dengan tampilan antarmuka, sedangkan *User Experience* (UX) berkaitan dengan kenyamanan dan kemudahan pengguna saat berinteraksi dengan aplikasi. *Tailwind CSS* adalah kerangka kerja CSS berbasis *utility class* yang digunakan untuk membangun tampilan secara konsisten dan responsif. Pada proyek ini, Tailwind CSS v4 digunakan bersama komponen React untuk menyusun halaman publik, formulir pemesanan, dan dasbor admin.')

    h2(doc, '2.6  Pengembangan Web (Front-End dan Back-End)')
    p(doc, 'Pengembangan *front-end* berfokus pada bagian aplikasi yang dilihat dan digunakan langsung oleh pengguna, seperti halaman katalog, formulir, tombol aksi, dan tampilan status. Pengembangan *back-end* berfokus pada logika server, validasi data, akses basis data, autentikasi, serta integrasi layanan eksternal. Dalam proyek ini, *front-end* dibangun dengan React dan Tailwind CSS, sedangkan *back-end* memanfaatkan *Server Action*, *Route Handler* Next.js, fungsi RPC PostgreSQL, dan layanan Supabase.')

    h2(doc, '2.7  Keamanan Aplikasi Web')
    p(doc, 'Keamanan aplikasi web bertujuan melindungi data, akses pengguna, dan integritas proses bisnis. Proyek ini mengacu pada panduan *OWASP Top 10* dan sebagian kontrol *OWASP ASVS* Level 1 sebagai rujukan praktik keamanan. Penerapan yang tercatat dalam dokumen `docs/KEAMANAN.md` meliputi validasi input dengan Zod, pengendalian akses berbasis peran, pemeriksaan kepemilikan data, RLS Supabase, *rate limiting*, cookie sesi yang aman, pencatatan *security event*, pembatasan sumber daya gambar, serta pemeriksaan keamanan struktural melalui skrip `npm run security:check`. Penyebutan ini merupakan rujukan praktik, bukan klaim sertifikasi keamanan formal.')

    h2(doc, '2.8  Pembayaran Daring Midtrans')
    p(doc, '*Midtrans* adalah layanan gerbang pembayaran yang menyediakan mekanisme pembayaran daring. Pada proyek Akbar Wisata, Midtrans diintegrasikan melalui Snap untuk pembuatan transaksi pembayaran. Mode yang digunakan dalam pengembangan adalah *sandbox*, sehingga transaksi yang terjadi merupakan simulasi pembayaran untuk kebutuhan pengujian. Status pembayaran diperbarui melalui notifikasi/*webhook* dan pemeriksaan status transaksi, kemudian disinkronkan ke data pemesanan di basis data.')


def build_bab3(doc):
    h1(doc, 'BAB 3\nPROSES KERJA')
    h2(doc, '3.1  Gambaran Umum Aplikasi')
    p(doc, 'Akbar Wisata adalah aplikasi web pemesanan perjalanan yang menyediakan layanan tiket bus, kamar hotel, dan paket wisata. Aplikasi memiliki area publik untuk pelanggan dan dasbor admin untuk pengelolaan operasional. Halaman yang teridentifikasi dalam kode proyek adalah sebagai berikut:')
    numbered(doc, [
        'Beranda (`/`): menampilkan bagian utama pencarian, destinasi populer, paket tur, keunggulan layanan, testimoni, dan ajakan aksi.',
        'Bus (`/bus`) dan Detail Bus (`/bus/[id]`): menampilkan daftar bus, penyaringan, informasi jadwal, terminal naik/turun, fasilitas, harga, dan ulasan.',
        'Hotel (`/hotel`) dan Detail Hotel (`/hotel/[id]`): menampilkan daftar hotel, detail fasilitas, pilihan kamar, harga per malam, dan ulasan.',
        'Paket Tour (`/tour`) dan Detail Tour (`/tour/[slug]`): menampilkan daftar paket wisata, itinerary, fasilitas termasuk/tidak termasuk, harga, dan ulasan.',
        'Bantuan/CS (`/cs`): menampilkan formulir kontak, informasi kontak, jam operasional, dan riwayat pesan pengguna yang masuk.',
        'Riwayat (`/riwayat`): menampilkan daftar pesanan aktif dan dibatalkan, status pembayaran, aksi bayar, pembatalan, dan ulasan.',
        'Profil (`/profile`): menampilkan data akun, status verifikasi nomor telepon, unggah foto profil, dan pengubahan kata sandi.',
        'Login/Daftar (`/login`, `/register`): menyediakan autentikasi email/kata sandi dan opsi masuk dengan Google.',
        'Verifikasi Telepon (`/verifikasi-telepon`): menangani permintaan dan verifikasi kode OTP nomor telepon.',
        'Pemesanan (`/booking/bus/[id]`, `/booking/hotel/[id]`, `/booking/tour/[id]`): formulir pemesanan sesuai jenis layanan.',
        'Pembayaran (`/pembayaran/[bookingId]` dan `/pembayaran/[bookingId]/selesai`): menampilkan ringkasan pembayaran, status, tenggat waktu, dan hasil pembayaran Midtrans.',
        'Dashboard Admin (`/admin`) dan sub-halamannya: ringkasan, pesanan, pendapatan, pesan CS, pengguna, bus, hotel, tour, destinasi, terminal, diskon, ulasan, dan keamanan.',
    ])

    h2(doc, '3.2  Alur Perencanaan dan Pelaksanaan')
    p(doc, 'Pelaksanaan proyek dilakukan melalui tahapan berikut:')
    numbered(doc, [
        '*Analisis kebutuhan.* Penulis mengidentifikasi kebutuhan utama aplikasi perjalanan daring, yaitu katalog layanan, pemesanan, autentikasi, pembayaran, riwayat pesanan, dan pengelolaan admin. Kebutuhan ini diterjemahkan menjadi fitur yang terlihat pada struktur route, aksi server, dan skema basis data.',
        '*Pemodelan sistem dan basis data.* Penulis menyusun model proses menggunakan diagram *use case* dan *activity diagram*, serta model data menggunakan ERD. Skema basis data diwujudkan melalui migrasi Supabase (`supabase/migrations/0001` sampai `0023`) yang mencakup tabel, relasi, fungsi RPC, pemicu, indeks, dan kebijakan RLS.',
        '*Perancangan antarmuka.* Penulis merancang tampilan halaman publik dan dasbor admin agar pengguna dapat menelusuri layanan, melakukan pemesanan, dan memantau status transaksi. Rancangan antarmuka diwujudkan dalam komponen React dan halaman Next.js. [Catatan: artefak wireframe/desain Figma/Canva perlu dikonfirmasi dan dilampirkan oleh penulis].',
        '*Pengembangan basis data dan aplikasi.* Penulis mengimplementasikan tabel dan logika bisnis di Supabase/PostgreSQL, lalu membangun fitur aplikasi menggunakan Next.js, TypeScript, Tailwind CSS, dan Supabase. Integrasi pembayaran menggunakan Midtrans Snap mode *sandbox*. Verifikasi telepon menggunakan mekanisme OTP dengan penyedia bawaan mode konsol untuk pengembangan.',
        '*Pengujian dan dokumentasi.* Penulis melakukan pemeriksaan tipe TypeScript, *build*, dan pengecekan keamanan struktural (`npm run security:check`). Pengujian fungsional dilakukan pada skenario utama yang tersedia. Seluruh proses dan hasil didokumentasikan dalam laporan ini.',
    ], marker='Langkah ')

    h2(doc, '3.3  Alat dan Bahan')
    h3(doc, 'A. Perangkat Lunak Desain dan Pemodelan')
    bullets(doc, [
        'Figma / Canva / draw.io: [konfirmasi alat yang benar-benar digunakan untuk desain antarmuka atau diagram].',
        'Mermaid CLI (`@mermaid-js/mermaid-cli`): digunakan untuk merender sumber diagram Mermaid menjadi gambar PNG.',
        'Visual Studio Code: digunakan sebagai editor kode sumber. [opsional, konfirmasi jika digunakan].',
    ])
    h3(doc, 'B. Perangkat Lunak Pengembangan dan Basis Data')
    add_table(doc,
        ['No', 'Perangkat Lunak', 'Keterangan'],
        [
            ['1', 'Visual Studio Code', 'Editor kode untuk pengembangan aplikasi.'],
            ['2', 'OpenCode', 'Asisten pengembangan berbasis AI yang digunakan selama proses pengerjaan proyek.'],
            ['3', 'Node.js dan npm', 'Runtime JavaScript dan pengelola paket; proyek menggunakan Node.js v24.16.0 (lingkungan pengembangan).'],
            ['4', 'Next.js 16.4.6', 'Framework React App Router untuk aplikasi web.'],
            ['5', 'React 19.3.0', 'Pustaka UI untuk membangun komponen antarmuka.'],
            ['6', 'TypeScript 5.x', 'Bahasa pemrograman bertipe statis untuk kode aplikasi.'],
            ['7', 'Tailwind CSS v4', 'Framework CSS utility untuk styling antarmuka.'],
            ['8', 'Supabase (@supabase/supabase-js 2.118.0, @supabase/ssr 0.12.7)', 'Layanan PostgreSQL, Auth, Storage, dan RPC.'],
            ['9', 'Midtrans (midtrans-client 1.4.3)', 'Integrasi pembayaran Snap mode sandbox.'],
            ['10', 'Zod 4.6.7', 'Validasi skema input di sisi server/klien.'],
            ['11', 'Git', 'Pengendalian versi kode sumber.'],
            ['12', 'Google Chrome', 'Peramban untuk pengujian dan pratinjau aplikasi.'],
        ],
        widths=[1, 4, 7], center_cols={0})

    h3(doc, 'C. Perangkat Keras')
    add_table(doc,
        ['No', 'Perangkat Keras', 'Spesifikasi'],
        [
            ['1', 'Laptop/PC pengembangan', '[Isi merek/model, prosesor, RAM, penyimpanan, sistem operasi]'],
            ['2', 'Koneksi internet', '[Isi jenis/kebutuhan koneksi untuk akses Supabase/Midtrans/npm]'],
        ],
        widths=[1, 4, 7], center_cols={0})

    h3(doc, 'D. Bahasa Pemrograman dan Teknologi Pendukung')
    bullets(doc, [
        'TypeScript: bahasa utama untuk kode aplikasi Next.js, Server Action, validasi, dan utilitas.',
        'JavaScript: digunakan pada berkas konfigurasi/skrip tertentu.',
        'HTML: struktur markup yang dihasilkan melalui JSX/React.',
        'CSS: styling melalui Tailwind CSS v4 dan berkas `app/globals.css`.',
        'SQL: migrasi, fungsi RPC, trigger, indeks, dan kebijakan RLS pada Supabase/PostgreSQL.',
    ])

    h2(doc, '3.4  Jadwal Projek')
    add_table(doc,
        ['No', 'Tahapan', 'Waktu', 'Kegiatan'],
        [
            ['1', 'Perencanaan', '[tanggal]', 'Analisis kebutuhan, penentuan fitur, dan ruang lingkup aplikasi.'],
            ['2', 'Perancangan', '[tanggal]', 'Pembuatan use case, activity diagram, ERD, dan rancangan antarmuka.'],
            ['3', 'Pembuatan Basis Data', '[tanggal]', 'Penyusunan migrasi Supabase, tabel, relasi, RPC, trigger, dan RLS.'],
            ['4', 'Implementasi Autentikasi dan Halaman', '[tanggal]', 'Pembuatan halaman publik, login/register, profil, dan verifikasi OTP.'],
            ['5', 'Implementasi Pemesanan dan Pembayaran', '[tanggal]', 'Pembuatan alur booking bus/hotel/tour, promo, S&K, dan integrasi Midtrans sandbox.'],
            ['6', 'Dashboard Admin', '[tanggal]', 'Pembuatan modul admin untuk katalog, pesanan, pengguna, diskon, CS, ulasan, pendapatan, dan keamanan.'],
            ['7', 'Pengujian', '[tanggal]', 'Pemeriksaan tipe, build, security check, dan pengujian fungsional.'],
            ['8', 'Finalisasi Laporan', '[tanggal]', 'Penyusunan dokumentasi laporan PjBL dan lampiran.'],
            ['9', 'Presentasi', '[tanggal]', 'Presentasi hasil proyek dan demonstrasi aplikasi.'],
        ],
        widths=[0.8, 2.8, 2.2, 6.2], caption='Jadwal Pelaksanaan Proyek', caption_no=1, center_cols={0})


def build_bab4(doc):
    h1(doc, 'BAB 4\nHASIL PERANCANGAN')
    h2(doc, '4.1  Business Model Canvas (BMC)')
    p(doc, 'Business Model Canvas digunakan untuk menggambarkan model bisnis Akbar Wisata secara ringkas. Isi BMC berikut disusun sebagai model bisnis yang realistis untuk layanan agen perjalanan daring dan disesuaikan dengan fitur yang dikembangkan dalam proyek.')
    add_table(doc,
        ['Elemen BMC', 'Uraian'],
        [
            ['Customer Segments', 'Wisatawan individu atau kelompok kecil yang membutuhkan pemesanan tiket bus, kamar hotel, atau paket wisata secara daring; calon pelanggan yang mencari informasi perjalanan terstruktur.'],
            ['Value Propositions', 'Pemesanan layanan perjalanan dalam satu platform; informasi jadwal/harga/ketersediaan yang terstruktur; alur pembayaran daring; riwayat pesanan; dukungan layanan pelanggan.'],
            ['Channels', 'Website Akbar Wisata, peramban desktop/mobile, WhatsApp layanan pelanggan, dan kanal digital lain yang dapat dikembangkan.'],
            ['Customer Relationship', 'Layanan bantuan CS, notifikasi status pemesanan/pembayaran melalui sistem, riwayat pesanan, serta pengelolaan ulasan pelanggan.'],
            ['Revenue Streams', 'Potensi pendapatan dari margin/komisi pemesanan bus, hotel, dan paket tour; biaya layanan; kerja sama promosi/diskon mitra. [Model komisi nyata perlu dikonfirmasi pemilik bisnis].'],
            ['Key Resources', 'Aplikasi web Next.js, basis data Supabase/PostgreSQL, tim pengembang/admin, data katalog mitra, infrastruktur hosting, dan layanan pembayaran Midtrans.'],
            ['Key Activities', 'Pengelolaan katalog layanan, pemrosesan pemesanan, verifikasi pembayaran, konfirmasi pemenuhan pesanan, layanan pelanggan, pemeliharaan sistem, dan pemantauan keamanan.'],
            ['Key Partnerships', 'Mitra PO bus, mitra hotel/penginapan, penyedia paket tour lokal, Midtrans sebagai gerbang pembayaran, Supabase sebagai layanan backend, dan penyedia hosting/domain.'],
            ['Cost Structure', 'Biaya pengembangan dan pemeliharaan aplikasi, biaya hosting/domain, biaya layanan Supabase/Midtrans sesuai penggunaan, biaya operasional admin/CS, dan biaya promosi.'],
        ],
        widths=[4, 10], caption='Business Model Canvas Akbar Wisata', caption_no=2)

    h2(doc, '4.2  Deskripsi Produk dan Peran Pengguna')
    p(doc, 'Produk yang dikembangkan adalah website pemesanan layanan perjalanan Akbar Wisata. Sistem membedakan hak akses berdasarkan status autentikasi dan peran pengguna. Berdasarkan implementasi kode, peran aplikasi yang digunakan adalah `user` dan `admin`.')
    numbered(doc, [
        '*Guest (Tamu).* Pengguna yang belum masuk dapat melihat halaman publik seperti beranda, katalog bus, hotel, paket tour, detail layanan, dan pusat bantuan. Saat tamu mencoba mengakses alur yang membutuhkan autentikasi, sistem mengarahkan ke halaman login/daftar.',
        '*User/Pelanggan.* Pengguna terdaftar dapat masuk, memverifikasi nomor telepon melalui OTP, mengelola profil, melakukan pemesanan bus/hotel/tour, memasukkan kode promo, menyetujui syarat dan ketentuan, melakukan pembayaran, melihat riwayat pesanan, membatalkan pesanan sesuai aturan, memberi ulasan, dan mengirim pesan ke layanan pelanggan.',
        '*Admin.* Administrator memiliki akses ke dasbor admin untuk mengelola katalog, terminal, destinasi, diskon, pesanan, pengguna, ulasan, pesan CS, laporan pendapatan, dan log keamanan. Aksi admin dicatat melalui mekanisme log/audit yang tersedia.',
    ])

    h2(doc, '4.3  Kebutuhan Fungsional')
    p(doc, 'Kebutuhan fungsional berikut disusun berdasarkan fitur yang teridentifikasi pada kode proyek.')
    add_table(doc,
        ['ID', 'Kebutuhan Fungsional', 'Aktor', 'Prioritas'],
        [
            ['KF-01', 'Sistem menyediakan pendaftaran akun dengan nama, email, nomor telepon, dan kata sandi.', 'Guest', 'Tinggi'],
            ['KF-02', 'Sistem menyediakan login email/kata sandi, login Google, dan logout.', 'Guest/User/Admin', 'Tinggi'],
            ['KF-03', 'Sistem menyediakan verifikasi nomor telepon melalui OTP sebelum pengguna dapat melakukan pemesanan.', 'User', 'Tinggi'],
            ['KF-04', 'Sistem menampilkan katalog bus, hotel, dan paket tour beserta detail informasi layanan.', 'Guest/User', 'Tinggi'],
            ['KF-05', 'Sistem menyediakan pencarian dan penyaringan data katalog pada halaman daftar.', 'Guest/User', 'Tinggi'],
            ['KF-06', 'Sistem menampilkan detail bus termasuk jadwal, harga, kursi, terminal naik/turun, dan informasi terkait.', 'Guest/User', 'Tinggi'],
            ['KF-07', 'Sistem memungkinkan pengguna memesan tiket bus dengan memilih tanggal dan kursi.', 'User', 'Tinggi'],
            ['KF-08', 'Sistem memungkinkan pengguna memesan kamar hotel dengan memilih kamar dan tanggal menginap.', 'User', 'Tinggi'],
            ['KF-09', 'Sistem memungkinkan pengguna memesan paket tour dengan memilih tanggal, jumlah peserta, titik penjemputan, dan jam penjemputan.', 'User', 'Tinggi'],
            ['KF-10', 'Sistem membatasi jam penjemputan tour pada pilihan 04.00, 09.00, dan 23.00 WIB.', 'User/Sistem', 'Tinggi'],
            ['KF-11', 'Sistem menyediakan input kode promo dan perhitungan diskon sesuai ketentuan promo.', 'User', 'Sedang'],
            ['KF-12', 'Sistem mewajibkan persetujuan Syarat & Ketentuan sebelum pemesanan diproses.', 'User', 'Tinggi'],
            ['KF-13', 'Sistem membuat transaksi pembayaran Midtrans Snap dan menampilkan status pembayaran.', 'User/Sistem', 'Tinggi'],
            ['KF-14', 'Sistem menampilkan riwayat pesanan, status pemesanan, dan status pembayaran.', 'User', 'Tinggi'],
            ['KF-15', 'Sistem memungkinkan pembatalan pesanan sesuai aturan status pembayaran/pemenuhan.', 'User', 'Tinggi'],
            ['KF-16', 'Sistem memungkinkan pengguna memberi ulasan untuk pesanan yang memenuhi syarat.', 'User', 'Sedang'],
            ['KF-17', 'Sistem menyediakan pusat bantuan/CS untuk mengirim pesan dan melihat balasan.', 'Guest/User/Admin', 'Sedang'],
            ['KF-18', 'Admin dapat mengelola data katalog bus, hotel, kamar, tour, destinasi, terminal, dan diskon.', 'Admin', 'Tinggi'],
            ['KF-19', 'Admin dapat mengelola pesanan, pengguna, ulasan, pesan CS, laporan pendapatan, dan log keamanan.', 'Admin', 'Tinggi'],
        ],
        widths=[1.2, 8.3, 2.5, 2], caption='Kebutuhan Fungsional Sistem', caption_no=3, center_cols={0,3})

    h2(doc, '4.4  Kebutuhan Non Fungsional')
    add_table(doc,
        ['ID', 'Kategori', 'Kebutuhan Non Fungsional'],
        [
            ['KNF-01', 'Security', 'Sistem menerapkan validasi input, kontrol akses berbasis peran, RLS Supabase, pembatasan rate limit pada aksi sensitif, dan penyimpanan rahasia melalui variabel lingkungan.'],
            ['KNF-02', 'Security', 'Nomor telepon wajib diverifikasi sebelum pemesanan; OTP disimpan dalam bentuk hash dan memiliki batas waktu/percohaan.'],
            ['KNF-03', 'Usability', 'Antarmuka menggunakan bahasa Indonesia, navigasi konsisten, dan tampilan responsif untuk desktop maupun perangkat bergerak.'],
            ['KNF-04', 'Performance', 'Data katalog publik dapat dimuat melalui mekanisme cache Next.js; daftar katalog memiliki mode pemuatan dan penyaringan sisi klien.'],
            ['KNF-05', 'Reliability', 'Pembaruan status pembayaran menggunakan verifikasi signature Midtrans dan sinkronisasi status; stok bus/kamar dikelola per tanggal melalui tabel inventori.'],
            ['KNF-06', 'Compatibility', 'Aplikasi dapat diakses melalui peramban modern seperti Google Chrome dan mendukung lingkungan pengembangan Node.js/Next.js yang terdokumentasi.'],
            ['KNF-07', 'Maintainability', 'Kode dipisahkan ke dalam route, komponen, aksi server, validasi, utilitas, dan migrasi basis data untuk memudahkan pemeliharaan.'],
        ],
        widths=[1.5, 2.5, 10], caption='Kebutuhan Non Fungsional Sistem', caption_no=4, center_cols={0})

    h2(doc, '4.5  Business Rule')
    p(doc, 'Aturan bisnis berikut diambil dari implementasi kode dan migrasi basis data. Aturan dicantumkan secara faktual, termasuk keterbatasan yang masih ada.')
    numbered(doc, [
        'Pengguna harus masuk (*login*) sebelum dapat mengakses halaman pemesanan, riwayat, profil, verifikasi telepon, dan area admin.',
        'Nomor telepon pengguna harus terverifikasi sebelum membuat pemesanan. Pemeriksaan dilakukan pada aksi pembuatan booking dan endpoint pembuatan pembayaran.',
        'Persetujuan Syarat & Ketentuan wajib dicentang sebelum pemesanan diproses; versi S&K diambil dari data legal di basis data.',
        'Pemesanan bus wajib memilih tanggal keberangkatan dan kursi; jumlah kursi yang dipilih harus sesuai quantity dan tidak boleh bentrok dengan pemesanan aktif lain pada tanggal yang sama.',
        'Ketersediaan bus dan kamar hotel dikelola per tanggal melalui tabel inventori (`bus_inventory`, `room_inventory`); tanggal yang belum dibuka atau ditutup tidak dapat dipesan.',
        'Pemesanan hotel wajib memiliki tanggal *check-in* dan *check-out* yang valid; stok kamar diperiksa untuk setiap malam menginap.',
        'Pemesanan tour wajib memiliki titik penjemputan, kota, dan alamat minimal 10 karakter; jam penjemputan hanya boleh 04.00, 09.00, atau 23.00 WIB.',
        'Antarmuka pemesanan tour menampilkan aturan minimal 2 peserta. Namun, validasi skema saat ini menerima `quantity` minimal 1 dan RPC `create_booking_secure` juga menetapkan minimal 1; ketidaksesuaian ini dicatat sebagai poin perbaikan.',
        'Kode promo divalidasi di server: harus aktif, dalam periode berlaku, memenuhi kuota, memenuhi minimal pembelian, sesuai tipe/item, dan nilai diskon tidak melebihi subtotal.',
        'Pesanan bus/hotel yang sudah dibayar berstatus menunggu konfirmasi pemenuhan; pesanan tour otomatis dikonfirmasi setelah pembayaran berhasil tersinkronisasi.',
        'Admin tidak dapat mengubah status pesanan menjadi dikonfirmasi/selesai jika `payment_status` belum `paid`.',
        'Pembatalan mandiri oleh pengguna untuk pesanan belum dibayar hanya dapat dilakukan saat status `pending` dan status pembayaran `unpaid/failed/expired`. Untuk pesanan sudah dibayar tetapi belum dikonfirmasi mitra, alur pembatalan diajukan sebagai permintaan refund (`refund_status = diajukan`).',
        'Batas waktu pembayaran dibuat saat token pembayaran dibuat dan digunakan oleh tugas cron kedaluwarsa; pesanan kedaluwarsa dibatalkan dan stok dilepas.',
    ])


    h2(doc, '4.6  Use Case Diagram')
    p(doc, 'Diagram *use case* menggambarkan interaksi aktor dengan sistem Akbar Wisata. Aktor yang diidentifikasi adalah Guest, User/Pelanggan, dan Admin.')
    add_gambar(doc, os.path.join(ASSETS, 'use-case.png'), 'Use Case Diagram Akbar Wisata', 1, width_cm=15.5)
    p(doc, 'Penjelasan aktor pada diagram *use case* adalah sebagai berikut:')
    numbered(doc, [
        '*Guest (Tamu).* Guest dapat melihat beranda, menelusuri katalog bus/hotel/tour, melakukan pencarian/penyaringan, melihat detail layanan, mengakses pusat bantuan, serta melakukan pendaftaran atau login. Guest tidak dapat membuat pemesanan sebelum masuk.',
        '*User/Pelanggan.* User adalah pengguna terdaftar yang telah masuk. User dapat melakukan verifikasi nomor telepon, memesan layanan, menggunakan kode promo, menyetujui S&K, melakukan pembayaran, melihat riwayat, membatalkan pesanan sesuai aturan, memberi ulasan, mengelola profil, dan mengirim pesan CS.',
        '*Admin.* Admin adalah pengguna dengan peran `admin` yang dapat mengelola katalog, terminal, destinasi, diskon, pesanan, pengguna, ulasan, pesan CS, laporan pendapatan, dan log keamanan melalui dasbor admin.',
    ])

    h2(doc, '4.7  Activity Diagram')
    p(doc, 'Diagram aktivitas digunakan untuk menggambarkan alur proses utama pada sistem.')
    h3(doc, '4.7.1  Activity Diagram Login dan Verifikasi')
    add_gambar(doc, os.path.join(ASSETS, 'activity-login.png'), 'Activity Diagram Login dan Verifikasi', 2, width_cm=14)
    p(doc, 'Diagram ini menggambarkan proses masuk pengguna menggunakan email/kata sandi atau Google. Setelah autentikasi berhasil, sistem memeriksa status verifikasi nomor telepon. Jika belum terverifikasi, pengguna diarahkan ke halaman verifikasi OTP sebelum dapat melanjutkan ke alur pemesanan.')

    h3(doc, '4.7.2  Activity Diagram Pemesanan dan Pembayaran')
    add_gambar(doc, os.path.join(ASSETS, 'activity-pemesanan.png'), 'Activity Diagram Pemesanan dan Pembayaran', 3, width_cm=14)
    p(doc, 'Diagram ini menggambarkan alur pemesanan layanan hingga pembayaran. Sistem memvalidasi login, verifikasi telepon, data pemesanan, persetujuan S&K, stok/ketersediaan, dan kode promo melalui *server action* serta RPC `create_booking_secure`. Setelah booking dibuat, pengguna diarahkan ke halaman pembayaran Midtrans.')

    h3(doc, '4.7.3  Activity Diagram Admin Mengelola Pesanan')
    add_gambar(doc, os.path.join(ASSETS, 'activity-admin.png'), 'Activity Diagram Admin Mengelola Pesanan', 4, width_cm=14)
    p(doc, 'Diagram ini menggambarkan alur admin dalam memantau dan mengelola pesanan. Admin dapat memperbarui status pesanan dengan aturan bahwa pesanan belum dibayar tidak dapat dikonfirmasi/selesai. Pada alur pemenuhan bus/hotel, admin dapat melakukan konfirmasi pemenuhan; pada kasus gagal, pesanan dapat dibatalkan dan stok dilepas.')

    h2(doc, '4.8  Entity Relationship Diagram (ERD)')
    p(doc, 'ERD menggambarkan struktur data utama Akbar Wisata. Diagram disusun berdasarkan migrasi Supabase `0001` sampai `0023`. Basis data memiliki 21 tabel utama pada skema `public`, dua tipe enum (`booking_type`, `booking_status`), serta fungsi RPC, trigger, indeks, dan kebijakan RLS.')
    add_gambar(doc, os.path.join(ASSETS, 'erd.png'), 'Entity Relationship Diagram Basis Data Akbar Wisata', 5, width_cm=15.5)
    p(doc, 'Penjelasan relasi utama pada ERD adalah sebagai berikut:')
    numbered(doc, [
        'Satu `profiles` dapat memiliki banyak `bookings`, `reviews`, `cs_messages`, `phone_otps`, dan `security_events` yang terkait dengan aktivitas pengguna.',
        'Satu `bus_companies` dapat memiliki banyak `buses`; satu `buses` dapat memiliki banyak `bus_inventory` untuk pengelolaan stok kursi per tanggal.',
        'Satu `hotels` dapat memiliki banyak `rooms`; satu `rooms` dapat memiliki banyak `room_inventory` untuk pengelolaan stok kamar per tanggal menginap.',
        'Satu `bus_terminals` dapat direferensikan oleh banyak `buses` dan `bookings` sebagai terminal naik atau turun.',
        'Satu `bookings` dapat memiliki satu `payments` aktif terkait `order_id`, banyak `booking_vouchers`, banyak `email_logs`, dan dapat dikaitkan dengan `reviews` serta `discounts`.',
        'Satu `discounts` dapat digunakan oleh banyak `bookings`, dengan validasi kuota, periode, target layanan, dan batas pemakaian.',
        'Tabel `legal_pages` menyimpan dokumen legal seperti syarat ketentuan dan kebijakan pembatalan; tabel `admin_logs` dan `security_events` menyimpan jejak aktivitas administratif/keamanan.',
    ])

    h2(doc, '4.9  Struktur Tabel Basis Data')
    p(doc, 'Struktur tabel berikut dirangkum dari migrasi Supabase dan `types/database.ts`. Kolom kunci, tipe, dan keterangannya disajikan untuk entitas utama. Detail lengkap dapat dilihat pada Lampiran 1.')

    # --- 4.9 Tabel struktur utama ---
    h3(doc, 'Struktur Tabel profiles')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK, FK ke auth.users(id), NOT NULL'],
        ['2','full_name','text','Nama lengkap pengguna, nullable'],
        ['3','phone','text','Nomor telepon, nullable'],
        ['4','phone_verified_at','timestamptz','Waktu verifikasi nomor telepon, nullable'],
        ['5','avatar_url','text','URL foto profil, nullable'],
        ['6','role','text',"Peran pengguna, NOT NULL, default 'user', CHECK user/admin"],
        ['7','created_at','timestamptz','Waktu pembuatan, default now()'],
        ['8','updated_at','timestamptz','Waktu pembaruan, default now()'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel bus_companies')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK, default gen_random_uuid()'],
        ['2','name','text','Nama PO bus, NOT NULL'],
        ['3','logo_url','text','Logo PO, nullable'],
        ['4','slug','text','Slug unik, nullable/unik'],
        ['5','description','text','Deskripsi PO, nullable'],
        ['6','rating','numeric','Rating, nullable'],
        ['7','photos','text[]',"Daftar foto PO, default '{}'"],
        ['8','is_active','boolean','Status aktif, default true'],
        ['9','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel buses')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','name','text','Nama bus, NOT NULL'],
        ['3','class','text','Kelas bus, NOT NULL'],
        ['4','origin','text','Kota asal, NOT NULL'],
        ['5','destination','text','Kota tujuan, NOT NULL'],
        ['6','departure_time','time','Jam berangkat, NOT NULL'],
        ['7','arrival_time','time','Jam tiba, NOT NULL'],
        ['8','price','integer','Harga, NOT NULL, CHECK >=0'],
        ['9','total_seats','integer','Total kursi, NOT NULL, CHECK >0'],
        ['10','company_id','uuid','FK ke bus_companies(id), nullable'],
        ['11','boarding_terminal_id','uuid','FK ke bus_terminals(id), nullable'],
        ['12','dropoff_terminal_id','uuid','FK ke bus_terminals(id), nullable'],
        ['13','facilities','text[]','Fasilitas, nullable'],
        ['14','is_active','boolean','Status aktif, default true'],
        ['15','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel bus_terminals')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','city','text','Kota terminal, NOT NULL'],
        ['3','name','text','Nama terminal, NOT NULL, UNIQUE(city,name)'],
        ['4','address','text','Alamat, nullable'],
        ['5','lat/lng','numeric','Koordinat, nullable'],
        ['6','maps_url','text','URL peta, nullable'],
        ['7','is_active','boolean','Status aktif, default true'],
        ['8','is_primary','boolean','Terminal utama per kota, default false'],
        ['9','created_at/updated_at','timestamptz','Cap waktu'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel hotels')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','name','text','Nama hotel, NOT NULL'],
        ['3','city','text','Kota, NOT NULL'],
        ['4','address','text','Alamat, NOT NULL'],
        ['5','description','text','Deskripsi, nullable'],
        ['6','rating','numeric(2,1)','Rating 0-5, default 0'],
        ['7','image_url','text','Gambar, nullable'],
        ['8','facilities','jsonb','Fasilitas, default []'],
        ['9','is_active','boolean','Status aktif, default true'],
        ['10','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel rooms')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','hotel_id','uuid','FK ke hotels(id), NOT NULL'],
        ['3','name','text','Nama kamar, NOT NULL'],
        ['4','price_per_night','integer','Harga per malam, CHECK >=0'],
        ['5','capacity','integer','Kapasitas, CHECK >0'],
        ['6','stock','integer','Stok default, CHECK >=0'],
        ['7','image_url','text','Gambar, nullable'],
        ['8','is_active','boolean','Status aktif, default true'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel tour_packages')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','slug','text','Slug unik, NOT NULL'],
        ['3','title','text','Judul paket, NOT NULL'],
        ['4','destination','text','Destinasi, NOT NULL'],
        ['5','duration','text','Durasi, NOT NULL'],
        ['6','price','integer','Harga, CHECK >=0'],
        ['7','description','text','Deskripsi, nullable'],
        ['8','itinerary/includes/excludes/images','jsonb','Konten paket, default []'],
        ['9','image_url','text','Gambar utama, nullable'],
        ['10','is_active','boolean','Status aktif, default true'],
        ['11','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel destinations')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','name','text','Nama destinasi, NOT NULL'],
        ['3','slug','text','Slug unik, NOT NULL'],
        ['4','tagline','text','Tagline, nullable'],
        ['5','image_url','text','Gambar, nullable'],
        ['6','is_active','boolean','Status aktif, default true'],
        ['7','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel discounts')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','code','text','Kode promo unik, nullable'],
        ['3','name','text','Nama promo, NOT NULL'],
        ['4','type','text','percent/fixed, NOT NULL'],
        ['5','value','numeric','Nilai diskon, >0'],
        ['6','applies_to','text','all/bus/hotel/tour'],
        ['7','item_id','text','Target item tertentu, nullable'],
        ['8','min_purchase','integer','Minimal pembelian, default 0'],
        ['9','max_discount','integer','Batas diskon, nullable'],
        ['10','start_date/end_date','timestamptz','Periode berlaku, nullable'],
        ['11','quota','integer','Kuota, nullable'],
        ['12','used_count','integer','Jumlah terpakai, default 0'],
        ['13','is_active','boolean','Status aktif, default true'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel bookings')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','user_id','uuid','FK ke profiles(id), NOT NULL'],
        ['3','type','booking_type','bus/hotel/tour'],
        ['4','item_id/item_name','text','Referensi dan snapshot item'],
        ['5','start_date/end_date','date','Tanggal perjalanan/menginap'],
        ['6','quantity','integer','Jumlah, default 1, CHECK >0'],
        ['7','total_price/final_price','integer','Subtotal dan harga akhir'],
        ['8','discount_id/discount_amount','uuid/integer','Diskon yang diterapkan'],
        ['9','status','booking_status','pending/dikonfirmasi/selesai/dibatalkan'],
        ['10','payment_status','text','unpaid/paid/failed/expired/refunded'],
        ['11','order_id/snap_token','text','Data Midtrans, order_id unik'],
        ['12','paid_at/payment_expires_at','timestamptz','Waktu bayar dan kedaluwarsa'],
        ['13','pickup_*','text/numeric/time','Data penjemputan tour dan catatan'],
        ['14','fulfillment_status','text','Status pemenuhan pesanan'],
        ['15','terms_accepted/terms_version','boolean/text','Persetujuan S&K'],
        ['16','refund_*','text/timestamptz','Data permintaan/proses refund'],
        ['17','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel payments')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','booking_id','uuid','FK ke bookings(id), NOT NULL'],
        ['3','order_id','text','Order Midtrans unik, NOT NULL'],
        ['4','gross_amount','integer','Nominal pembayaran, nullable'],
        ['5','payment_type','text','Metode pembayaran, nullable'],
        ['6','transaction_status','text','Status transaksi Midtrans, nullable'],
        ['7','raw_response','jsonb','Respons mentah notifikasi, nullable'],
        ['8','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel reviews')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','user_id','uuid','FK ke profiles(id), NOT NULL'],
        ['3','type','text','bus/hotel/tour'],
        ['4','item_id','text','ID item yang diulas, NOT NULL'],
        ['5','booking_id','uuid','FK ke bookings(id), unik (satu ulasan per booking)'],
        ['6','rating','integer','Nilai 1-5'],
        ['7','comment','text','Komentar, nullable'],
        ['8','is_visible','boolean','Tampil publik, default true'],
        ['9','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel cs_messages')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','user_id','uuid','FK ke profiles(id), nullable (tamu bisa kirim)'],
        ['3','name/email/message','text','Data pesan, NOT NULL'],
        ['4','subject/phone','text','Subjek dan telepon, nullable'],
        ['5','admin_reply','text','Balasan admin, nullable'],
        ['6','replied_at/replied_by','timestamptz/uuid','Metadata balasan'],
        ['7','status','text','baru/dibaca/dibalas/selesai'],
        ['8','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel booking_vouchers')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','booking_id','uuid','FK ke bookings(id), NOT NULL'],
        ['3','file_path','text','Path file di storage privat, NOT NULL'],
        ['4','file_name','text','Nama file, NOT NULL'],
        ['5','voucher_code','text','Kode voucher, nullable'],
        ['6','created_by','uuid','FK ke profiles(id), nullable'],
        ['7','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel phone_otps')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','user_id','uuid','FK ke profiles(id), NOT NULL'],
        ['3','phone','text','Nomor tujuan, NOT NULL'],
        ['4','code_hash','text','Hash OTP, NOT NULL (bukan plaintext)'],
        ['5','expires_at','timestamptz','Batas kedaluwarsa, NOT NULL'],
        ['6','attempts','integer','Jumlah percobaan, default 0'],
        ['7','consumed_at','timestamptz','Waktu dipakai, nullable'],
        ['8','ip_hash','text','Hash IP, nullable'],
        ['9','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel legal_pages')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','slug','text','PK, mis. syarat-ketentuan'],
        ['2','title','text','Judul dokumen, NOT NULL'],
        ['3','content','text','Isi dokumen, NOT NULL'],
        ['4','version','text',"Versi dokumen, default '1.0'"],
        ['5','is_active','boolean','Status aktif, default true'],
        ['6','created_at/updated_at','timestamptz','Cap waktu'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel bus_inventory')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','bus_id','uuid','FK ke buses(id)'],
        ['3','travel_date','date','Tanggal keberangkatan, unik dengan bus_id'],
        ['4','seats_total','integer','Total kursi, >=0'],
        ['5','seats_booked','integer','Kursi terpesan, <= seats_total'],
        ['6','is_open','boolean','Status buka pemesanan'],
        ['7','updated_at','timestamptz','Waktu pembaruan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel room_inventory')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','room_id','uuid','FK ke rooms(id)'],
        ['3','stay_date','date','Tanggal menginap, unik dengan room_id'],
        ['4','rooms_total','integer','Total kamar, >=0'],
        ['5','rooms_booked','integer','Kamar terpesan, <= rooms_total'],
        ['6','price_override','integer','Harga override, nullable'],
        ['7','is_open','boolean','Status buka pemesanan'],
        ['8','updated_at','timestamptz','Waktu pembaruan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel admin_logs')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','admin_id','uuid','FK ke profiles(id), nullable'],
        ['3','action','text','Aksi, NOT NULL'],
        ['4','entity','text','Entitas, NOT NULL'],
        ['5','entity_id','text','ID entitas, nullable'],
        ['6','created_at','timestamptz','Waktu aksi'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel email_logs')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','booking_id','uuid','FK ke bookings(id), nullable'],
        ['3','template','text','Template email, CHECK'],
        ['4','to_email','text','Email tujuan, NOT NULL'],
        ['5','status','text','sent/failed/skipped'],
        ['6','error','text','Kesalahan, nullable'],
        ['7','created_at','timestamptz','Waktu pembuatan'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})

    h3(doc, 'Struktur Tabel security_events')
    add_table(doc, ['No','Nama Kolom','Tipe','Keterangan'], [
        ['1','id','uuid','PK'],
        ['2','event_type','text','Jenis event, NOT NULL'],
        ['3','severity','text','info/warning/critical'],
        ['4','actor_id','uuid','FK ke profiles(id), nullable'],
        ['5','actor_role','text','Peran aktor, nullable'],
        ['6','target_type/target_id','text','Target event, nullable'],
        ['7','detail','jsonb','Detail aman, default {}'],
        ['8','created_at','timestamptz','Waktu event'],
    ], widths=[0.8,3.2,2.5,7.5], center_cols={0})


    h2(doc, '4.10  Wireframe')
    p(doc, 'Wireframe merupakan rancangan awal tata letak antarmuka sebelum implementasi visual akhir. Artefak wireframe/desain fidelity tinggi belum disertakan otomatis dalam repositori ini. Penulis perlu melampirkan gambar wireframe asli dari alat desain yang digunakan.')
    add_kotak_placeholder(doc, '[PLACEHOLDER Gambar Wireframe]\nUnggah gambar wireframe ke laporan/assets/wireframe.png\ndan perbarui laporan bila diperlukan.', height_cm=6)
    caption_gambar(doc, 'Wireframe Halaman Utama Akbar Wisata (Placeholder)', 6)


def build_bab5(doc):
    h1(doc, 'BAB 5\nHASIL PROYEK')
    p(doc, 'Bab ini menyajikan hasil implementasi antarmuka, pengujian fungsional, ringkasan keamanan, dan keterbatasan proyek. Tangkapan layar harus diambil dari aplikasi yang berjalan dan disimpan di `laporan/assets/screenshots/`; bila belum tersedia, placeholder dicantumkan.')

    def shot(fname, caption, no):
        pth = os.path.join(ASSETS, 'screenshots', fname)
        add_gambar(doc, pth, caption, no, width_cm=15)

    h2(doc, '5.1  Mockup/Tampilan Web')
    h3(doc, '5.1.1  Halaman Beranda')
    shot('beranda.png', 'Tampilan Halaman Beranda', 7)
    p(doc, 'Halaman beranda menampilkan hero, tab pencarian layanan, destinasi populer, paket tour, keunggulan layanan, testimoni, dan ajakan aksi.')

    h3(doc, '5.1.2  Halaman Bus')
    shot('bus.png', 'Tampilan Halaman Daftar Bus', 8)
    p(doc, 'Halaman bus menampilkan daftar jadwal bus dengan informasi rute, kelas, harga, dan fasilitas yang dapat disaring oleh pengguna.')

    h3(doc, '5.1.3  Halaman Detail Bus')
    shot('detail-bus.png', 'Tampilan Halaman Detail Bus', 9)
    p(doc, 'Halaman detail bus menampilkan informasi jadwal, terminal naik/turun, fasilitas, harga, ulasan, dan tombol pemesanan.')

    h3(doc, '5.1.4  Halaman Hotel')
    shot('hotel.png', 'Tampilan Halaman Hotel', 10)
    p(doc, 'Halaman hotel menampilkan daftar hotel beserta lokasi, rating, dan harga awal kamar yang tersedia.')

    h3(doc, '5.1.5  Halaman Paket Tour')
    shot('tour.png', 'Tampilan Halaman Paket Tour', 11)
    p(doc, 'Halaman paket tour menampilkan daftar paket wisata dengan destinasi, durasi, harga, dan akses ke halaman detail.')

    h3(doc, '5.1.6  Form Pemesanan')
    shot('form-pemesanan.png', 'Tampilan Form Pemesanan', 12)
    p(doc, 'Form pemesanan menyesuaikan jenis layanan. Untuk bus mencakup tanggal dan kursi; hotel mencakup kamar dan tanggal menginap; tour mencakup peserta, titik penjemputan, dan jam penjemputan.')

    h3(doc, '5.1.7  Verifikasi Telepon')
    shot('verifikasi-telepon.png', 'Tampilan Verifikasi Nomor Telepon', 13)
    p(doc, 'Halaman verifikasi telepon digunakan untuk meminta dan memasukkan kode OTP sebelum pengguna dapat melanjutkan pemesanan.')

    h3(doc, '5.1.8  Halaman Pembayaran')
    shot('pembayaran.png', 'Tampilan Halaman Pembayaran', 14)
    p(doc, 'Halaman pembayaran menampilkan ringkasan pesanan, batas waktu pembayaran, status, dan tombol pembayaran Midtrans Snap.')

    h3(doc, '5.1.9  Riwayat Pesanan')
    shot('riwayat.png', 'Tampilan Riwayat Pesanan', 15)
    p(doc, 'Halaman riwayat menampilkan pesanan aktif dan dibatalkan, status pembayaran/pemenuhan, serta aksi yang tersedia sesuai aturan.')

    h3(doc, '5.1.10  Halaman Profil')
    shot('profil.png', 'Tampilan Halaman Profil', 16)
    p(doc, 'Halaman profil menampilkan informasi akun, status verifikasi nomor telepon, pembaruan profil, dan pengubahan kata sandi.')

    h3(doc, '5.1.11  Pusat Bantuan')
    shot('bantuan.png', 'Tampilan Pusat Bantuan', 17)
    p(doc, 'Halaman bantuan menyediakan formulir kontak, informasi kontak resmi, jam operasional, dan riwayat pesan pengguna.')

    h3(doc, '5.1.12  Dashboard Admin')
    shot('admin-dashboard.png', 'Tampilan Dashboard Admin', 18)
    p(doc, 'Dashboard admin menampilkan ringkasan metrik, pendapatan, pesanan terbaru, serta navigasi ke modul pengelolaan data operasional.')

    h2(doc, '5.2  Pengujian')
    p(doc, 'Pengujian fungsional direncanakan untuk skenario utama. Kolom hasil dapat diperbarui setelah pengujian dijalankan pada lingkungan yang terkonfigurasi.')
    add_table(doc,
        ['No', 'Skenario', 'Hasil yang Diharapkan', 'Hasil Pengujian', 'Status'],
        [
            ['1', 'Registrasi akun dengan data valid', 'Akun berhasil dibuat dan pengguna dapat melanjutkan ke login/verifikasi', '[isi setelah uji]', '[Belum diuji]'],
            ['2', 'Login dengan kredensial valid', 'Pengguna masuk dan diarahkan sesuai status verifikasi', '[isi setelah uji]', '[Belum diuji]'],
            ['3', 'Verifikasi OTP nomor telepon', 'Kode valid menandai nomor terverifikasi; kode salah/kedaluwarsa ditolak', '[isi setelah uji]', '[Belum diuji]'],
            ['4', 'Pemesanan bus dengan kursi tersedia', 'Booking dibuat, stok/kursi tervalidasi, pengguna diarahkan ke pembayaran', '[isi setelah uji]', '[Belum diuji]'],
            ['5', 'Pemesanan hotel dengan tanggal valid', 'Booking dibuat, stok kamar per malam tervalidasi', '[isi setelah uji]', '[Belum diuji]'],
            ['6', 'Pemesanan tour dengan jam jemput valid', 'Booking dibuat dengan pickup time 04.00/09.00/23.00 WIB', '[isi setelah uji]', '[Belum diuji]'],
            ['7', 'Kode promo valid/invalid', 'Promo valid menghitung diskon; promo invalid menampilkan pesan penolakan', '[isi setelah uji]', '[Belum diuji]'],
            ['8', 'Pembayaran Midtrans sandbox', 'Status pembayaran tersinkronisasi setelah notifikasi/pemeriksaan status', '[isi setelah uji]', '[Belum diuji]'],
            ['9', 'Akses halaman admin oleh non-admin', 'Akses ditolak atau dialihkan sesuai guard', '[isi setelah uji]', '[Belum diuji]'],
            ['10', 'Admin mengubah status pesanan belum dibayar menjadi dikonfirmasi', 'Sistem menolak perubahan status', '[isi setelah uji]', '[Belum diuji]'],
        ],
        widths=[0.7,3.2,4.2,3.2,1.7], caption='Pengujian Fungsional Sistem', caption_no=5, center_cols={0,4})

    h2(doc, '5.3  Keamanan Aplikasi')
    p(doc, 'Ringkasan keamanan berikut merujuk pada `docs/KEAMANAN.md` dan implementasi kode. Dokumen tersebut memetakan kontrol ke *OWASP Top 10 (2021)* dan sebagian *OWASP ASVS 4.0 Level 1*. Status kontrol tidak diklaim sebagai sertifikasi keamanan.')
    bullets(doc, [
        '*Kontrol akses.* Rute terlindungi menggunakan proxy Next.js, pemeriksaan peran admin, pemeriksaan kepemilikan data, dan RLS Supabase.',
        '*Validasi input.* Input server divalidasi menggunakan Zod; filter sensitif dibatasi; aplikasi menghindari `dangerouslySetInnerHTML`.',
        '*Kerahasiaan data.* Modul rahasia menggunakan `server-only`; OTP disimpan sebagai hash HMAC-SHA256; cookie sesi menggunakan `httpOnly`, `sameSite=lax`, dan `secure` di produksi.',
        '*Integritas pembayaran.* Notifikasi Midtrans diverifikasi dengan signature SHA512 dan perbandingan `gross_amount`.',
        '*Pencatatan keamanan.* Tabel `security_events` mencatat event penting tanpa menyimpan OTP/token/nomor lengkap.',
        '*Pemeriksaan otomatis.* Skrip `npm run security:check` melakukan pengecekan struktural. Hasil audit dependensi terdokumentasi di `docs/KEAMANAN.md`, termasuk temuan moderat transitive yang belum diperbaiki karena dampak breaking change.',
    ])

    h2(doc, '5.4  Keterbatasan')
    numbered(doc, [
        'Pembayaran Midtrans masih menggunakan mode *sandbox*, bukan transaksi produksi.',
        'OTP bawaan proyek menggunakan provider `console` secara default; provider Fonnte/Twilio tersedia di kode tetapi memerlukan konfigurasi lingkungan produksi.',
        'Data bus/hotel dapat berasal dari data contoh/fallback ketika mode dummy aktif atau data belum diisi lengkap.',
        'Beberapa aksi server admin (pemenuhan/voucher/inventori lanjutan) dan permintaan pembatalan refund sudah ada di lapisan aksi/RPC, tetapi belum seluruhnya memiliki antarmuka pengguna yang terhubung.',
        'Aplikasi belum dinyatakan siap produksi penuh; diperlukan konfigurasi deployment, domain, pengujian end-to-end, dan penguatan operasional sebelum digunakan nyata.',
    ])


def build_bab6(doc):
    h1(doc, 'BAB 6\nPENUTUP')
    h2(doc, '6.1  Kesimpulan')
    p(doc, 'Berdasarkan hasil perancangan dan implementasi yang telah dilakukan, proyek Website Tour and Travel "Akbar Wisata" berhasil dikembangkan sebagai aplikasi web pemesanan layanan tiket bus, kamar hotel, dan paket wisata. Aplikasi menyediakan fitur katalog, autentikasi pengguna, verifikasi nomor telepon, pemesanan, integrasi pembayaran Midtrans mode *sandbox*, riwayat pesanan, serta dasbor admin untuk pengelolaan operasional. Perancangan basis data diwujudkan melalui migrasi Supabase/PostgreSQL dengan 21 tabel utama, fungsi RPC, trigger, indeks, dan kebijakan RLS yang mendukung aturan bisnis utama.')
    p(doc, 'Meskipun demikian, proyek ini masih memiliki keterbatasan, terutama pada mode pembayaran sandbox, mode OTP pengembangan, ketersediaan sebagian antarmuka lanjutan, dan kebutuhan konfigurasi produksi. Oleh karena itu, aplikasi telah memenuhi tujuan pembelajaran dan pengembangan prototipe fungsional, tetapi masih memerlukan penyempurnaan sebelum digunakan sebagai layanan produksi.')

    h2(doc, '6.2  Saran')
    numbered(doc, [
        'Melakukan deployment aplikasi ke lingkungan produksi dengan domain resmi, konfigurasi HTTPS, backup, dan pemantauan log.',
        'Mengaktifkan Midtrans produksi setelah pengujian menyeluruh dan penyiapan kredensial resmi.',
        'Mengganti OTP mode console dengan penyedia SMS/WhatsApp produksi yang andal serta menambah pengamanan anti-penyalahgunaan.',
        'Melengkapi integrasi antarmuka untuk alur pemenuhan pesanan, voucher, pengelolaan inventori harian, dan permintaan refund.',
        'Menjalin kerja sama dengan mitra PO bus, hotel, dan penyedia tour agar data katalog dan ketersediaan bersifat nyata.',
        'Menambahkan fitur e-tiket/voucher otomatis yang terhubung penuh ke alur admin dan pelanggan.',
        'Menyediakan versi bahasa Inggris dan peningkatan aksesibilitas untuk memperluas jangkauan pengguna.',
    ])


def build_rujukan(doc):
    h1(doc, 'DAFTAR RUJUKAN')
    p(doc, 'Daftar rujukan berikut memuat sumber yang relevan dan dapat diverifikasi. Penulis perlu memverifikasi tanggal akses sebelum pencetakan akhir.')
    refs = [
        'Midtrans. (2026). *Midtrans Technical Documentation*. https://docs.midtrans.com/ [Diakses: tanggal akses perlu diisi].',
        'Next.js. (2026). *Next.js Documentation*. Vercel. https://nextjs.org/docs [Diakses: tanggal akses perlu diisi].',
        'OWASP Foundation. (2021). *OWASP Top Ten*. https://owasp.org/www-project-top-ten/ [Diakses: tanggal akses perlu diisi].',
        'OWASP Foundation. (2021). *OWASP Application Security Verification Standard 4.0.3*. https://owasp.org/www-project-application-security-verification-standard/ [Diakses: tanggal akses perlu diisi].',
        'PostgreSQL Global Development Group. (2026). *PostgreSQL Documentation*. https://www.postgresql.org/docs/ [Diakses: tanggal akses perlu diisi].',
        'Supabase. (2026). *Supabase Documentation*. https://supabase.com/docs [Diakses: tanggal akses perlu diisi].',
        'Tailwind Labs. (2026). *Tailwind CSS Documentation*. https://tailwindcss.com/docs [Diakses: tanggal akses perlu diisi].',
        'Zod. (2026). *Zod Documentation*. https://zod.dev/ [Diakses: tanggal akses perlu diisi].',
    ]
    for r in refs:
        pg = doc.add_paragraph()
        pg.paragraph_format.left_indent = Cm(1.0)
        pg.paragraph_format.first_line_indent = Cm(-1.0)
        pg.paragraph_format.line_spacing = 1.5
        pg.paragraph_format.space_after = Pt(0)
        # italicize *...*
        from _lib import _emit_runs, run_font
        _emit_runs(pg, r, size=12)


def build_lampiran(doc):
    h1(doc, 'LAMPIRAN')

    doc.add_paragraph('Lampiran 1  Struktur Tabel Basis Data Lengkap', style='Lampiran')
    p(doc, 'Lampiran ini merangkum tabel utama basis data Akbar Wisata berdasarkan migrasi Supabase. Kolom lengkap mengikuti definisi pada `supabase/migrations/0001_schema.sql` sampai `0023_security_hardening.sql`.')
    add_table(doc, ['No','Tabel','Ringkasan Kolom/Fungsi Utama'], [
        ['1','profiles','id, full_name, phone, phone_verified_at, avatar_url, role, created_at, updated_at'],
        ['2','bus_companies','id, name, logo_url, slug, description, rating, photos, is_active, created_at'],
        ['3','buses','id, name, class, origin, destination, departure/arrival_time, price, total_seats, company_id, terminal FKs, facilities, is_active'],
        ['4','bus_terminals','id, city, name, address, lat, lng, maps_url, notes, is_active, is_primary, timestamps'],
        ['5','hotels','id, name, city, address, description, rating, image_url, facilities, is_active, created_at'],
        ['6','rooms','id, hotel_id, name, price_per_night, capacity, stock, image_url, is_active'],
        ['7','tour_packages','id, slug, title, destination, duration, price, description, itinerary/includes/excludes/images, image_url, is_active'],
        ['8','destinations','id, name, slug, tagline, image_url, is_active, created_at'],
        ['9','discounts','id, code, name, type, value, applies_to, item_id, min/max/period/quota/used_count, is_active'],
        ['10','bookings','id, user_id, type, item, dates, qty, prices, payment fields, pickup fields, fulfillment, terms, refund, inventory_released'],
        ['11','payments','id, booking_id, order_id, gross_amount, payment_type, transaction_status, raw_response, created_at'],
        ['12','reviews','id, user_id, type, item_id, booking_id, rating, comment, is_visible, created_at'],
        ['13','cs_messages','id, user_id, name, email, subject, phone, message, admin_reply, replied metadata, status, created_at'],
        ['14','booking_vouchers','id, booking_id, file_path, file_name, voucher_code, created_by, created_at'],
        ['15','email_logs','id, booking_id, template, to_email, status, error, created_at'],
        ['16','bus_inventory','id, bus_id, travel_date, seats_total, seats_booked, is_open, timestamps'],
        ['17','room_inventory','id, room_id, stay_date, rooms_total, rooms_booked, price_override, is_open, timestamps'],
        ['18','admin_logs','id, admin_id, action, entity, entity_id, created_at'],
        ['19','legal_pages','slug PK, title, content, version, is_active, timestamps'],
        ['20','phone_otps','id, user_id, phone, code_hash, expires_at, attempts, consumed_at, ip_hash, created_at'],
        ['21','security_events','id, event_type, severity, actor_id, actor_role, target_type, target_id, detail, created_at'],
    ], widths=[0.8,3.2,10], caption='Ringkasan Struktur Tabel Basis Data', caption_no=6, center_cols={0})

    doc.add_paragraph('Lampiran 2  Potongan Kode Penting', style='Lampiran')
    p(doc, 'Potongan berikut menunjukkan inti validasi pemesanan pada RPC `create_booking_secure` (diringkas, tanpa rahasia). Implementasi lengkap ada pada migrasi Supabase.')
    code = doc.add_paragraph()
    code.paragraph_format.left_indent = Cm(0.5)
    code.paragraph_format.line_spacing = 1.0
    code.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = code.add_run(
        "create or replace function public.create_booking_secure(...)\n"
        "returns uuid language plpgsql security definer as $$\n"
        "begin\n"
        "  -- wajib login, nomor telepon terverifikasi, dan accept_terms = true\n"
        "  -- harga dibaca dari katalog database (bukan dari client)\n"
        "  -- bus: validasi kursi, cek inventory per tanggal, cek bentrok kursi\n"
        "  -- hotel: validasi check-in/out, cek room_inventory setiap malam\n"
        "  -- tour: validasi pickup address/city, pickup_time in ('04:00','09:00','23:00')\n"
        "  -- promo: lock row, cek aktif/periode/kuota/min_purchase/applies_to\n"
        "  -- insert bookings status pending, update stok/used_count\n"
        "  return v_booking_id;\n"
        "end; $$;"
    )
    run_font(run, size=10)
    run.font.name = 'Consolas'
    p(doc, 'Catatan: nilai kunci API, token, dan rahasia tidak dicantumkan dalam laporan.')

    doc.add_paragraph('Lampiran 3  Daftar Variabel Lingkungan (Nama Saja)', style='Lampiran')
    p(doc, 'Daftar berikut hanya mencantumkan nama variabel lingkungan yang digunakan proyek. Nilai tidak dicantumkan.')
    add_table(doc, ['No','Nama Variabel','Keterangan'], [
        ['1','NEXT_PUBLIC_SUPABASE_URL','URL proyek Supabase (publik).'],
        ['2','NEXT_PUBLIC_SUPABASE_ANON_KEY','Kunci anon Supabase (publik).'],
        ['3','NEXT_PUBLIC_SITE_URL','URL publik aplikasi.'],
        ['4','NEXT_PUBLIC_USE_DUMMY_DATA','Mode data dummy (true/false).'],
        ['5','SUPABASE_SERVICE_ROLE_KEY','Kunci service role Supabase (server-only).'],
        ['6','MIDTRANS_SERVER_KEY','Kunci server Midtrans (server-only).'],
        ['7','NEXT_PUBLIC_MIDTRANS_CLIENT_KEY','Kunci klien Midtrans (publik).'],
        ['8','MIDTRANS_IS_PRODUCTION','Mode Midtrans produksi/sandbox.'],
        ['9','RESEND_API_KEY','Kunci API email Resend (opsional).'],
        ['10','EMAIL_FROM','Alamat pengirim email.'],
        ['11','CRON_SECRET','Rahasia otorisasi cron.'],
        ['12','OTP_PROVIDER','Provider OTP: console/fonnte/twilio.'],
        ['13','OTP_HASH_SECRET','Rahasia hash OTP.'],
        ['14','FONNTE_TOKEN','Token Fonnte (opsional).'],
        ['15','TWILIO_ACCOUNT_SID','SID Twilio (opsional).'],
        ['16','TWILIO_AUTH_TOKEN','Token Twilio (opsional).'],
        ['17','TWILIO_FROM','Nomor pengirim Twilio (opsional).'],
    ], widths=[0.8,5,8.2], caption='Daftar Nama Variabel Lingkungan', caption_no=7, center_cols={0})

    doc.add_paragraph('Lampiran 4  Dokumentasi Kegiatan', style='Lampiran')
    p(doc, 'Lampirkan foto/dokumentasi kegiatan pengerjaan proyek pada bagian ini.')
    for i, cap in enumerate(['Dokumentasi analisis kebutuhan', 'Dokumentasi pengembangan aplikasi', 'Dokumentasi pengujian/presentasi'], 19):
        add_kotak_placeholder(doc, f'[PLACEHOLDER FOTO KEGIATAN]\n{cap}', height_cm=4.5)
        caption_gambar(doc, cap, i)


def build_profil(doc):
    h1(doc, 'PROFIL PENULIS')
    p(doc, 'Bagian ini diisi oleh penulis dengan data yang sebenarnya. Jangan mencantumkan data sensitif yang tidak diperlukan.')
    add_table(doc, ['Bidang', 'Keterangan'], [
        ['Nama Lengkap', '[NAMA LENGKAP]'],
        ['NIS', '[NIS]'],
        ['Tempat, Tanggal Lahir', '[TEMPAT, DD MMMM YYYY]'],
        ['Kelas/Jurusan', '[KELAS] / Rekayasa Perangkat Lunak'],
        ['Sekolah', 'SMK Negeri 4 Kota Malang'],
        ['Alamat', '[ALAMAT]'],
        ['Email', '[EMAIL]'],
        ['Minat', '[Minat pengembangan web/desain/basis data/dll.]'],
        ['Proyek yang Dikerjakan', 'Website Tour and Travel "Akbar Wisata" — aplikasi pemesanan bus, hotel, dan paket tour berbasis Next.js dan Supabase.'],
    ], widths=[5,9], caption='Biodata Penulis', caption_no=8)
    p(doc, '[Tempatkan foto penulis ukuran 3x4 di sini jika diperlukan: laporan/assets/foto-penulis.jpg]')


def build():
    doc = setup_document()
    build_cover(doc)

    # Front matter: roman numerals starting at ii (cover is i, not shown)
    front = new_section(doc, WD_SECTION.NEW_PAGE)
    set_page_numbering(front, 'lowerRoman', 2)
    set_footer_page_number(front)

    build_kata_pengantar(doc)
    build_toc_pages(doc)

    # Main content: arabic starting at 1
    main = new_section(doc, WD_SECTION.NEW_PAGE)
    set_page_numbering(main, 'decimal', 1)
    set_footer_page_number(main)

    build_bab1(doc)
    build_bab2(doc)
    build_bab3(doc)
    build_bab4(doc)
    build_bab5(doc)
    build_bab6(doc)
    build_rujukan(doc)
    build_lampiran(doc)
    build_profil(doc)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    doc.save(OUT)
    print(f'Saved: {OUT}')


if __name__ == '__main__':
    build()
