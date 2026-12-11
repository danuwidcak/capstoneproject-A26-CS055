import { randomUUID } from 'node:crypto';
import pool from '../config/database.js';
import { HttpError } from '../utils/http-error.js';
import { validateMenuPayload } from '../utils/validation.js';

function mapMenu(row) {
  return {
    id: String(row.id),
    name: row.name,
    category: row.category,
    price: Number(row.price),
    available: Boolean(row.available),
    description: row.description || '',
    stokUmum: Number(row.stok_umum || 0),
    stokDada: Number(row.stok_dada || 0),
    stokPahaBawah: Number(row.stok_paha_bawah || 0),
    stokSayap: Number(row.stok_sayap || 0),
    stokPahaAtas: Number(row.stok_paha_atas || 0),
  };
}

export async function listMenus() {
  const [rows] = await pool.query('SELECT * FROM menus ORDER BY created_at ASC, name ASC');
  return rows.map(mapMenu);
}

export async function createMenu(body) {
  const data = validateMenuPayload(body);
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO menus
      (id, name, category, price, description, available, stok_umum, stok_dada, stok_paha_bawah, stok_sayap, stok_paha_atas)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.name,
      data.category,
      data.price,
      data.description,
      data.available ? 1 : 0,
      data.stok_umum ?? 0,
      data.stok_dada ?? 0,
      data.stok_paha_bawah ?? 0,
      data.stok_sayap ?? 0,
      data.stok_paha_atas ?? 0,
    ]
  );
  return getMenuById(id);
}

export async function getMenuById(id) {
  const [rows] = await pool.execute('SELECT * FROM menus WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw new HttpError(404, 'Menu tidak ditemukan.');
  return mapMenu(rows[0]);
}

export async function updateMenu(id, body) {
  const [rows] = await pool.execute('SELECT * FROM menus WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw new HttpError(404, 'Menu tidak ditemukan.');

  const existing = rows[0];
  const data = validateMenuPayload({
    name: existing.name,
    category: existing.category,
    price: Number(existing.price),
    description: existing.description || '',
    available: Boolean(existing.available),
    stokUmum: Number(existing.stok_umum || 0),
    stokDada: Number(existing.stok_dada || 0),
    stokPahaBawah: Number(existing.stok_paha_bawah || 0),
    stokSayap: Number(existing.stok_sayap || 0),
    stokPahaAtas: Number(existing.stok_paha_atas || 0),
    ...body,
  });
  const fields = Object.entries(data);
  if (!fields.length) throw new HttpError(400, 'Tidak ada data menu yang diperbarui.');

  const assignments = fields.map(([column]) => `\`${column}\` = ?`).join(', ');
  const values = fields.map(([column, value]) => (column === 'available' ? (value ? 1 : 0) : value));
  await pool.execute(`UPDATE menus SET ${assignments} WHERE id = ?`, [...values, id]);
  return getMenuById(id);
}

export async function deleteMenu(id) {
  const [result] = await pool.execute('DELETE FROM menus WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'Menu tidak ditemukan.');
  return { ok: true };
}
