import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import pool from './config/database.js';
import {
  importMenus,
  parseMenuCsv,
  resolveMenuCsvPath,
} from './services/menu-import.service.js';

const csvPath = resolveMenuCsvPath(process.argv[2]);

try {
  const csv = await readFile(csvPath, 'utf8');
  const menus = parseMenuCsv(csv);
  const result = await importMenus(menus);
  console.log(`${result.imported} menu berhasil disinkronkan dari ${csvPath}.`);
  console.log('Menu di luar CSV tidak dihapus; stok yang sudah ada dipertahankan untuk menu dengan ID dan nama yang sama.');
  console.log('Menu Dori diimpor tanpa stok ayam dan ditandai tidak tersedia sampai stok umum ditentukan.');
} catch (error) {
  console.error(`Import menu gagal: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
