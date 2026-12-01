import pool from '../config/database.js';

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

export async function getDashboardSummary() {
  const [[totals]] = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
       SUM(CASE WHEN status <> 'Dibatalkan' THEN 1 ELSE 0 END) AS totalTransactions,
       SUM(CASE WHEN status IN ('Menunggu', 'Diproses') THEN 1 ELSE 0 END) AS activeOrders
     FROM orders`
  );

  const [topRows] = await pool.query(
    `SELECT oi.menu_name AS name, SUM(oi.qty) AS qty, SUM(oi.subtotal) AS revenue
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.status <> 'Dibatalkan'
     GROUP BY oi.menu_name
     ORDER BY qty DESC, revenue DESC
     LIMIT 5`
  );

  const [dailyRows] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END) AS revenue,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN 1 ELSE 0 END) AS count
     FROM orders
     WHERE created_at >= UTC_DATE() - INTERVAL 4 DAY
     GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')`
  );

  const today = new Date();
  const dailyMap = new Map(
    dailyRows.map((row) => [row.date, { date: row.date, revenue: Number(row.revenue), count: Number(row.count) }])
  );
  const dailySales = [];
  for (let offset = 4; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const key = dateKey(day);
    dailySales.push(dailyMap.get(key) || { date: key, revenue: 0, count: 0 });
  }

  return {
    totalRevenue: Number(totals.totalRevenue || 0),
    totalTransactions: Number(totals.totalTransactions || 0),
    activeOrders: Number(totals.activeOrders || 0),
    topMenus: topRows.map((row) => ({
      name: row.name,
      qty: Number(row.qty),
      revenue: Number(row.revenue),
    })),
    dailySales,
  };
}

export async function getAiInsights() {
  const summary = await getDashboardSummary();
  if (summary.totalTransactions === 0) {
    return {
      summary: 'Belum ada data transaksi yang cukup untuk dianalisis.',
      recommendations: ['Catat beberapa pesanan terlebih dahulu agar sistem dapat menyusun insight penjualan.'],
    };
  }

  const top = summary.topMenus[0];
  const second = summary.topMenus[1];
  return {
    summary: `Dari ${summary.totalTransactions} transaksi tercatat dengan total pendapatan Rp${summary.totalRevenue.toLocaleString('id-ID')}, menu paling diminati adalah ${top?.name || '-'} (${top?.qty || 0} porsi).`,
    recommendations: [
      top
        ? `Pastikan stok bahan baku untuk ${top.name} selalu siap menjelang jam makan siang (11.30-13.30).`
        : 'Pantau ketersediaan stok menu utama setiap pagi.',
      second
        ? `Pertimbangkan paket bundling ${top.name} + ${second.name} untuk meningkatkan nilai rata-rata transaksi.`
        : 'Tawarkan minuman dingin sebagai paket hemat bersama menu ayam.',
      summary.activeOrders > 0
        ? `Saat ini ada ${summary.activeOrders} pesanan aktif yang perlu segera diproses.`
        : 'Semua pesanan saat ini sudah terselesaikan dengan baik.',
    ],
  };
}
