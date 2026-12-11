import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dbName = process.env.DB_NAME || 'pesanku_db';
if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
  throw new Error('DB_NAME hanya boleh berisi huruf, angka, dan garis bawah.');
}

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
  timezone: 'Z',
});

try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.query(`USE \`${dbName}\``);
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const schema = await readFile(path.resolve(currentDir, '../database/schema.sql'), 'utf8');
  await connection.query(schema);
  const [[stockColumn]] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'menus' AND COLUMN_NAME = 'stok_umum'`,
    [dbName]
  );
  if (Number(stockColumn.count) === 0) {
    await connection.query(
      'ALTER TABLE menus ADD COLUMN stok_umum INT UNSIGNED NOT NULL DEFAULT 0 AFTER available'
    );
  }
  console.log(`Database ${dbName} dan tabel PesanKu berhasil disiapkan.`);
} finally {
  await connection.end();
}
