import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../config/database.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TRANSACTIONS_CSV_PATH = path.resolve(
  currentDir,
  '../../../data-science/data/transaksi_flat.csv'
);
const REQUIRED_COLUMNS = [
  'kode_pesanan',
  'id_pesanan',
  'waktu_wib',
  'tanggal_wib',
  'jam_wib',
  'hari',
  'status',
  'dihitung_sebagai_penjualan',
  'menu_id',
  'menu_name',
  'kategori',
  'harga',
  'qty',
  'subtotal',
  'bagian_ayam',
  'jenis_nasi',
  'sambal',
  'total_pesanan',
  'customer_name',
];
const VALID_STATUSES = new Set(['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan']);
const CHICKEN_PARTS = {
  dada: 'dada',
  'paha-bawah': 'pahaBawah',
  sayap: 'sayap',
  'paha-atas': 'pahaAtas',
  paha: 'paha',
};
const SALE_COUNTED_STATUSES = new Set(['Menunggu', 'Diproses', 'Selesai']);

export function resolveTransactionsCsvPath(cliPath) {
  const configuredPath = cliPath || process.env.TRANSACTIONS_CSV_PATH;
  return configuredPath
    ? path.resolve(process.cwd(), configuredPath)
    : DEFAULT_TRANSACTIONS_CSV_PATH;
}

function parseCsvRow(line) {
  const fields = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && quoted && line[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error('CSV transaksi memiliki tanda kutip yang tidak berpasangan.');
  fields.push(field);
  return fields;
}

function integer(value, label, { minimum = 0, maximum = 1000000000 } = {}) {
  const normalized = String(value).trim();
  if (!/^\d+$/.test(normalized)) throw new Error(`${label} harus berupa bilangan bulat.`);
  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${label} berada di luar batas yang diizinkan.`);
  }
  return parsed;
}

function parseWibTimestamp(value, rowNumber) {
  const match = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) throw new Error(`Waktu pada baris ${rowNumber} tidak valid.`);
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const localWib = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    localWib.getUTCFullYear() !== year
    || localWib.getUTCMonth() !== month - 1
    || localWib.getUTCDate() !== day
    || localWib.getUTCHours() !== hour
    || localWib.getUTCMinutes() !== minute
    || localWib.getUTCSeconds() !== second
  ) {
    throw new Error(`Tanggal pada baris ${rowNumber} tidak valid.`);
  }
  const utc = new Date(Date.UTC(year, month - 1, day, hour - 7, minute, second));
  return utc.toISOString().slice(0, 19).replace('T', ' ');
}

export function parseTransactionsCsv(csv) {
  const lines = String(csv).replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) throw new Error('CSV transaksi kosong.');
  const headers = parseCsvRow(lines[0]).map((header) => header.trim());
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}.`);

  const orders = new Map();
  const sourceIds = new Set();
  const items = [];
  for (const [index, line] of lines.slice(1).entries()) {
    const rowNumber = index + 2;
    const values = parseCsvRow(line);
    if (values.length !== headers.length) {
      throw new Error(`Jumlah kolom transaksi pada baris ${rowNumber} tidak sesuai header.`);
    }
    const row = Object.fromEntries(headers.map((header, column) => [header, values[column].trim()]));
    if (!/^PK-\d{3,6}$/.test(row.kode_pesanan)) {
      throw new Error(`Kode pesanan pada baris ${rowNumber} tidak valid.`);
    }
    if (!VALID_STATUSES.has(row.status)) throw new Error(`Status pada baris ${rowNumber} tidak valid.`);
    const shouldCountAsSale = SALE_COUNTED_STATUSES.has(row.status);
    if (row.dihitung_sebagai_penjualan !== (shouldCountAsSale ? 'ya' : 'tidak')) {
      throw new Error(`Penanda penjualan pada baris ${rowNumber} tidak cocok dengan status.`);
    }
    const sourceOrderId = integer(row.id_pesanan, `ID pesanan baris ${rowNumber}`, { minimum: 1 });
    const price = integer(row.harga, `Harga baris ${rowNumber}`, { minimum: 1 });
    const qty = integer(row.qty, `Kuantitas baris ${rowNumber}`, { minimum: 1, maximum: 99 });
    const subtotal = integer(row.subtotal, `Subtotal baris ${rowNumber}`, { minimum: 1 });
    const totalAmount = integer(row.total_pesanan, `Total pesanan baris ${rowNumber}`, { minimum: 1 });
    if (price * qty !== subtotal) throw new Error(`Subtotal pada baris ${rowNumber} tidak sama dengan harga × kuantitas.`);
    if (!row.menu_id || !row.menu_name || row.menu_name.length > 80) {
      throw new Error(`Identitas menu pada baris ${rowNumber} tidak valid.`);
    }
    if (!row.customer_name || row.customer_name.length > 60) {
      throw new Error(`Nama pelanggan pada baris ${rowNumber} tidak valid.`);
    }

    const createdAt = parseWibTimestamp(row.waktu_wib, rowNumber);
    const order = orders.get(row.kode_pesanan);
    if (order) {
      if (
        order.sourceOrderId !== sourceOrderId
        || order.customerName !== row.customer_name
        || order.status !== row.status
        || order.totalAmount !== totalAmount
        || order.createdAt !== createdAt
      ) {
        throw new Error(`Data pesanan ${row.kode_pesanan} tidak konsisten antarbaris.`);
      }
    } else {
      if (sourceIds.has(sourceOrderId)) throw new Error(`ID pesanan sumber ${sourceOrderId} digunakan lebih dari sekali.`);
      sourceIds.add(sourceOrderId);
      orders.set(row.kode_pesanan, {
        code: row.kode_pesanan,
        sourceOrderId,
        customerName: row.customer_name,
        notes: '',
        status: row.status,
        totalItems: 0,
        totalAmount,
        createdAt,
      });
    }
    orders.get(row.kode_pesanan).totalItems += qty;

    const options = {};
    if (row.bagian_ayam) {
      const chickenPart = CHICKEN_PARTS[row.bagian_ayam];
      if (!chickenPart) throw new Error(`Bagian ayam pada baris ${rowNumber} tidak dikenali.`);
      options.chickenPart = chickenPart;
    }
    if (row.jenis_nasi) options.jenisNasi = row.jenis_nasi;
    if (row.sambal) options.sambal = row.sambal;

    items.push({
      code: row.kode_pesanan,
      menuId: row.menu_id,
      menuName: row.menu_name,
      category: row.kategori,
      price,
      qty,
      subtotal,
      options: Object.keys(options).length ? options : null,
    });
  }

  const subtotals = new Map();
  for (const item of items) {
    subtotals.set(item.code, (subtotals.get(item.code) || 0) + item.subtotal);
  }
  for (const order of orders.values()) {
    if (subtotals.get(order.code) !== order.totalAmount) {
      throw new Error(`Total rincian pesanan ${order.code} tidak sama dengan total pesanan.`);
    }
  }

  return { orders: [...orders.values()], items };
}

export async function importTransactions(data, database = pool) {
  const { orders, items } = data || {};
  if (!Array.isArray(orders) || orders.length === 0 || !Array.isArray(items) || items.length === 0) {
    throw new Error('Data transaksi kosong atau tidak valid.');
  }

  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    const menuIds = [...new Set(items.map((item) => item.menuId))];
    const [menuRows] = await connection.query('SELECT id, name FROM menus WHERE id IN (?)', [menuIds]);
    const menuById = new Map(menuRows.map((menu) => [String(menu.id), menu]));
    for (const item of items) {
      const menu = menuById.get(item.menuId);
      if (!menu || menu.name !== item.menuName) {
        throw new Error(`Menu sumber ${item.menuId} (${item.menuName}) tidak cocok dengan master menu.`);
      }
    }

    const codes = orders.map((order) => order.code);
    const [existingRows] = await connection.query(
      'SELECT id, code, source, source_order_id FROM orders WHERE code IN (?) FOR UPDATE',
      [codes]
    );
    const existingByCode = new Map(existingRows.map((order) => [order.code, order]));
    const conflicts = existingRows.filter((order) => order.source !== 'data-science');
    if (conflicts.length) {
      throw new Error(
        `Import dibatalkan karena kode ${conflicts[0].code} sudah digunakan transaksi operasional.`
      );
    }
    const sourceIdMismatch = orders.find((order) => {
      const existing = existingByCode.get(order.code);
      return existing && Number(existing.source_order_id) !== order.sourceOrderId;
    });
    if (sourceIdMismatch) {
      throw new Error(`ID sumber untuk kode pesanan ${sourceIdMismatch.code} berubah; import dibatalkan.`);
    }

    const orderIdByCode = new Map();
    for (const order of orders) {
      const existing = existingByCode.get(order.code);
      if (existing) {
        await connection.execute(
          `UPDATE orders
           SET source_order_id = ?, customer_name = ?, notes = ?, status = ?,
               total_items = ?, total_amount = ?, created_at = ?
           WHERE id = ? AND source = 'data-science'`,
          [
            order.sourceOrderId,
            order.customerName,
            order.notes,
            order.status,
            order.totalItems,
            order.totalAmount,
            order.createdAt,
            existing.id,
          ]
        );
        orderIdByCode.set(order.code, String(existing.id));
      } else {
        const [result] = await connection.execute(
          `INSERT INTO orders
            (code, customer_name, notes, status, total_items, total_amount, source, source_order_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'data-science', ?, ?)`,
          [
            order.code,
            order.customerName,
            order.notes,
            order.status,
            order.totalItems,
            order.totalAmount,
            order.sourceOrderId,
            order.createdAt,
          ]
        );
        orderIdByCode.set(order.code, String(result.insertId));
      }
    }

    const importedOrderIds = [...orderIdByCode.values()];
    await connection.query('DELETE FROM order_items WHERE order_id IN (?)', [importedOrderIds]);
    for (let offset = 0; offset < items.length; offset += 100) {
      const chunk = items.slice(offset, offset + 100);
      const values = chunk.map((item) => [
        orderIdByCode.get(item.code),
        item.menuId,
        item.menuName,
        item.price,
        item.qty,
        item.subtotal,
        item.options ? JSON.stringify(item.options) : null,
      ]);
      await connection.query(
        `INSERT INTO order_items (order_id, menu_id, menu_name, price, qty, subtotal, options)
         VALUES ?`,
        [values]
      );
    }

    await connection.query(
      `DELETE FROM orders
       WHERE source = 'data-science' AND code NOT IN (?)`,
      [codes]
    );
    await connection.commit();
    return { importedOrders: orders.length, importedItems: items.length };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
