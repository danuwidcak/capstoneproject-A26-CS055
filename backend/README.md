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

Untuk Windows PowerShell, gunakan `Copy-Item .env.example .env` sebagai pengganti `cp`.

Lihat `../README.md` untuk panduan integrasi frontend dan daftar endpoint.
