import 'dotenv/config';
import app from './app.js';
import pool from './config/database.js';

const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET || '';

if (jwtSecret.length < 32 || jwtSecret.includes('ganti-dengan-secret')) {
  console.error('JWT_SECRET wajib diisi dengan secret acak minimal 32 karakter.');
  process.exit(1);
}

try {
  await pool.query('SELECT 1');
  const server = app.listen(port, () => {
    console.log(`PesanKu API berjalan di http://localhost:${port}/api`);
  });

  async function shutdown() {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  console.error('Tidak dapat terhubung ke MySQL. Periksa konfigurasi backend/.env.');
  console.error(error.message);
  process.exit(1);
}
