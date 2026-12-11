import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import pool from './config/database.js';
import {
  importTransactions,
  parseTransactionsCsv,
  resolveTransactionsCsvPath,
} from './services/transaction-import.service.js';

const csvPath = resolveTransactionsCsvPath(process.argv[2]);

try {
  const csv = await readFile(csvPath, 'utf8');
  const data = parseTransactionsCsv(csv);
  const result = await importTransactions(data);
  console.log(
    `${result.importedOrders} pesanan dan ${result.importedItems} item berhasil disinkronkan dari ${csvPath}.`
  );
  console.log('Waktu WIB dikonversi satu kali ke UTC; baris detail kembar tetap dipertahankan.');
} catch (error) {
  console.error(`Import transaksi gagal: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
