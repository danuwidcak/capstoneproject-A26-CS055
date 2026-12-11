import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pool from './config/database.js';

const ownerName = process.env.SEED_OWNER_NAME || 'Pemilik Warung Mak Nyus';
const ownerEmail = String(process.env.SEED_OWNER_EMAIL || 'pemilik@maknyus.id').trim().toLowerCase();
const ownerPassword = process.env.SEED_OWNER_PASSWORD || 'maknyus2026';

const menus = [
  {
    id: 'm1', name: 'Nasi Ayam Geprek Original', category: 'Makanan', price: 15000,
    description: 'Ayam crispy digeprek sambal bawang pedas, nasi hangat, lalapan.', chicken: true,
  },
  {
    id: 'm2', name: 'Nasi Ayam Bakar Madu', category: 'Makanan', price: 18000,
    description: 'Ayam ungkep dibakar bumbu madu kecap manis, sambal terasi.', chicken: true,
  },
  {
    id: 'm3', name: 'Nasi Ayam Goreng Kremes', category: 'Makanan', price: 16000,
    description: 'Ayam goreng gurih dengan taburan kremesan renyah.', chicken: true,
  },
  {
    id: 'm4', name: 'Paket Geprek Komplit + Es Teh', category: 'Paket', price: 19000,
    description: 'Nasi Ayam Geprek, tahu tempe goreng, dan Es Teh Manis.', chicken: true,
  },
  {
    id: 'm5', name: 'Es Teh Manis', category: 'Minuman', price: 5000,
    description: 'Teh melati segar diseduh manis dengan es batu.', chicken: false,
  },
  {
    id: 'm6', name: 'Es Jeruk Peras', category: 'Minuman', price: 7000,
    description: 'Perasan jeruk asli tanpa sirup buatan.', chicken: false,
  },
  {
    id: 'm7', name: 'Tahu & Tempe Goreng (4 pcs)', category: 'Tambahan', price: 6000,
    description: 'Lauk pendamping hangat dengan bumbu ketumbar.', chicken: false,
  },
];

try {
  const passwordHash = await bcrypt.hash(ownerPassword, 12);
  await pool.execute(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES (?, ?, ?, 'owner')
     ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role)`,
    [ownerName, ownerEmail, passwordHash]
  );

  for (const menu of menus) {
    const stock = menu.chicken ? [0, 20, 20, 20, 20] : [0, 0, 0, 0, 0];
    await pool.execute(
      `INSERT IGNORE INTO menus
        (id, name, category, price, description, available, stok_umum, stok_dada, stok_paha_bawah, stok_sayap, stok_paha_atas)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`,
      [menu.id, menu.name, menu.category, menu.price, menu.description, ...stock]
    );
  }

  console.log('Data awal berhasil disiapkan.');
  console.log(`Email admin: ${ownerEmail}`);
  console.log('Password admin mengikuti nilai SEED_OWNER_PASSWORD pada file .env.');
} finally {
  await pool.end();
}
