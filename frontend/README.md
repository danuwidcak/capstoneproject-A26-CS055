# PesanKu Frontend

Antarmuka React + Vite untuk pembeli dan admin Warung Nasi Ayam Mak Nyus.

## Menjalankan aplikasi

```bash
npm install
```

Salin `.env.example` menjadi `.env` dan arahkan ke backend:

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

Jalankan Vite:

```bash
npm run dev
```

Jika `VITE_API_BASE_URL` kosong, aplikasi memakai Mock API lokal berbasis `localStorage`. Untuk menyimpan data ke MySQL, jalankan backend di folder `../backend` dan isi URL API seperti contoh di atas.

## Pengujian dan build

```bash
npm test
npm run build
```

Panduan lengkap setup MySQL dan backend tersedia di `../README.md`.
