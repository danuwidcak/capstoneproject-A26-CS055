# PesanKu Backend

REST API PesanKu menggunakan Node.js, Express, JWT, dan MySQL 8.

## Setup cepat

```bash
npm install
cp .env.example .env
```

Edit konfigurasi MySQL dan `JWT_SECRET` di `.env`, lalu jalankan:

```bash
npm run db:init
npm run db:seed
npm run dev
```

API berjalan di `http://localhost:3000/api`. Endpoint pemeriksaan: `GET /api/health`.

Setiap backend dijalankan atau dimulai ulang, backend menerapkan migrasi kolom provenance (`orders.source`, `orders.source_order_id`) dan stok umum yang belum ada, lalu menyinkronkan master menu serta transaksi historis sebelum API menerima permintaan. Sumber defaultnya adalah `../data-science/data/Dataset A26-CS055.csv` dan `../data-science/data/transaksi_flat.csv`. Untuk sinkronisasi langsung tanpa restart, jalankan `npm run db:import-menus` dan `npm run db:import-transactions`. Path alternatif dapat ditentukan dengan `MENU_CSV_PATH` atau `TRANSACTIONS_CSV_PATH` di `.env`, atau sebagai argumen perintah import.

Menu di luar CSV tidak dihapus. Stok dipertahankan jika ID dan nama menu sudah cocok; bila ID yang sama memiliki identitas menu berbeda, stok awal diambil dari CSV. Nasi Dori Katsu tidak memakai stok potongan ayam dan diimpor sebagai tidak tersedia sampai stok umum ditentukan. Transaksi memakai `kode_pesanan` sebagai identitas, mempertahankan status dan semua baris detail termasuk duplikat, serta mengonversi waktu WIB ke UTC satu kali. Konflik dengan kode pesanan transaksi operasional membatalkan sinkronisasi tanpa menimpa data operasional. Hanya pesanan bertanda sumber Data Science yang diperbarui/dihapus ketika CSV berubah. Jika sinkronisasi startup gagal, backend berhenti dengan pesan kesalahan yang jelas.

## Pengujian

Jalankan seluruh pengujian backend dengan:

```bash
npm test
```

Pengujian membuat database MySQL sementara dengan nama unik menggunakan kredensial `DB_*` di `.env`, lalu menghapusnya setelah selesai. Akun database perlu memiliki izin membuat dan menghapus database.

Untuk Windows PowerShell, gunakan `Copy-Item .env.example .env` sebagai pengganti `cp`.

Lihat `../README.md` untuk panduan integrasi frontend dan daftar endpoint.
