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

export async function getDashboardAnalytics() {
  const dateFilter = `created_at >= UTC_DATE() - INTERVAL 6 DAY
                      AND created_at < UTC_DATE() + INTERVAL 1 DAY`;
  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS totalTransactions,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN 1 ELSE 0 END) AS validTransactions,
            SUM(CASE WHEN status = 'Dibatalkan' THEN 1 ELSE 0 END) AS cancelledTransactions,
            COALESCE(SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END), 0) AS netRevenue
     FROM orders
     WHERE ${dateFilter}`
  );

  const [dailyRows] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END) AS revenue
     FROM orders
     WHERE ${dateFilter}
     GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')`
  );

  const [menuRows] = await pool.query(
    `SELECT oi.menu_name AS name, SUM(oi.qty) AS qty, SUM(oi.subtotal) AS revenue
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.status <> 'Dibatalkan'
       AND o.created_at >= UTC_DATE() - INTERVAL 6 DAY
       AND o.created_at < UTC_DATE() + INTERVAL 1 DAY
     GROUP BY oi.menu_name
     ORDER BY revenue DESC, qty DESC
     LIMIT 5`
  );

  const [peakRows] = await pool.query(
    `SELECT HOUR(CONVERT_TZ(created_at, '+00:00', '+07:00')) AS hour, COUNT(*) AS orderCount
     FROM orders
     WHERE status <> 'Dibatalkan'
       AND ${dateFilter}
     GROUP BY HOUR(created_at)
     ORDER BY orderCount DESC, hour ASC
     LIMIT 1`
  );

  const now = new Date();
  const dailyMap = new Map(
    dailyRows.map((row) => [row.date, Number(row.revenue)])
  );
  const dailyRevenue = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
    const date = dateKey(day);
    dailyRevenue.push({ date, revenue: dailyMap.get(date) || 0 });
  }

  const totalTransactions = Number(totals.totalTransactions || 0);
  const validTransactions = Number(totals.validTransactions || 0);
  const cancelledTransactions = Number(totals.cancelledTransactions || 0);
  const netRevenue = Number(totals.netRevenue || 0);
  const cancellationRate = totalTransactions
    ? Math.round((cancelledTransactions / totalTransactions) * 1000) / 10
    : 0;
  const topMenus = menuRows.map((row) => ({
    name: row.name,
    qty: Number(row.qty),
    revenue: Number(row.revenue),
  }));
  const peakHourRow = peakRows[0];
  const peakHour = peakHourRow
    ? `${String(Number(peakHourRow.hour)).padStart(2, '0')}:00`
    : null;

  const insights = [];
  if (topMenus[0]) {
    const revenueShare = netRevenue
      ? Math.round((topMenus[0].revenue / netRevenue) * 100)
      : 0;
    insights.push(
      `Kontributor utama: ${topMenus[0].name} mencatat ${formatRupiahForInsight(topMenus[0].revenue)} (${revenueShare}% pendapatan) dari ${topMenus[0].qty} porsi. Jaga ketersediaan stok dan evaluasi peluang bundling.`
    );
  }
  if (cancellationRate > 0) {
    insights.push(
      `Pembatalan: tingkat pembatalan ${cancellationRate}% (${cancelledTransactions} dari ${totalTransactions} pesanan). Tinjau alur konfirmasi dan catat alasan pembatalan.`
    );
  } else if (totalTransactions > 0) {
    insights.push('Tidak ada pesanan yang dibatalkan dalam periode ini. Pertahankan kejelasan informasi menu dan konfirmasi pesanan.');
  }
  if (peakHour) {
    insights.push(
      `Jam ramai: pesanan valid paling banyak tercatat sekitar pukul ${peakHour} WIB. Sesuaikan persiapan stok dan kapasitas layanan menjelang jam tersebut.`
    );
  }
  if (!totalTransactions) {
    insights.push('Belum ada transaksi dalam 7 hari terakhir. Insight akan muncul setelah pesanan mulai tercatat.');
  }

  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 6);

  return {
    period: { startDate: dateKey(start), endDate: dateKey(today) },
    metrics: {
      netRevenue,
      validTransactions,
      totalTransactions,
      cancelledTransactions,
      averageOrderValue: validTransactions ? Math.round(netRevenue / validTransactions) : 0,
      cancellationRate,
      peakHour,
      peakHourOrders: Number(peakHourRow?.orderCount || 0),
    },
    dailyRevenue,
    topMenus,
    insights,
  };
}

export async function getDataScienceAnalytics() {
  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS totalOrders,
            COALESCE(SUM(CASE WHEN status = 'Dibatalkan' THEN 1 ELSE 0 END), 0) AS cancelledOrders,
            COALESCE(SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END), 0) AS revenue,
            COALESCE(SUM(CASE WHEN status <> 'Dibatalkan' THEN total_items ELSE 0 END), 0) AS totalItems,
            MIN(DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d')) AS startDate,
            MAX(DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d')) AS endDate
     FROM orders`
  );
  const [dailyRows] = await pool.query(
    `SELECT DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d') AS date,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END) AS revenue,
            COUNT(*) AS orders,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN total_items ELSE 0 END) AS items
     FROM orders
     GROUP BY DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d')
     ORDER BY date ASC`
  );
  const [hourlyRows] = await pool.query(
    `SELECT HOUR(DATE_ADD(created_at, INTERVAL 7 HOUR)) AS hour,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN 1 ELSE 0 END) AS orders,
            SUM(CASE WHEN status <> 'Dibatalkan' THEN total_amount ELSE 0 END) AS revenue
     FROM orders
     GROUP BY HOUR(DATE_ADD(created_at, INTERVAL 7 HOUR))
     ORDER BY hour ASC`
  );
  const [statusRows] = await pool.query(
    `SELECT status, COUNT(*) AS orders
     FROM orders
     GROUP BY status
     ORDER BY FIELD(status, 'Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'), status`
  );
  const [menuRows] = await pool.query(
    `SELECT oi.menu_name AS name, MAX(m.category) AS category,
            SUM(oi.qty) AS qty, SUM(oi.subtotal) AS revenue,
            COUNT(DISTINCT o.id) AS orders
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     LEFT JOIN menus m ON m.id = oi.menu_id
     WHERE o.status <> 'Dibatalkan'
     GROUP BY oi.menu_name
     ORDER BY qty DESC, revenue DESC`
  );
  const preferenceQueries = [
    { title: 'Bagian Ayam', path: '$.chickenPart' },
    { title: 'Jenis Nasi', path: '$.jenisNasi' },
    { title: 'Pilihan Sambal', path: '$.sambal' },
  ];
  const preferences = await Promise.all(preferenceQueries.map(async ({ title, path }) => {
    const [rows] = await pool.execute(
      `SELECT JSON_UNQUOTE(JSON_EXTRACT(oi.options, ?)) AS label, SUM(oi.qty) AS qty
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.status <> 'Dibatalkan'
         AND JSON_EXTRACT(oi.options, ?) IS NOT NULL
       GROUP BY JSON_UNQUOTE(JSON_EXTRACT(oi.options, ?))
       ORDER BY qty DESC, label ASC`,
      [path, path, path]
    );
    return {
      title,
      items: rows.map((row) => ({ label: row.label, qty: Number(row.qty) })),
    };
  }));

  const totalOrders = Number(totals.totalOrders || 0);
  const revenue = Number(totals.revenue || 0);
  const validOrders = totalOrders - Number(totals.cancelledOrders || 0);
  return {
    period: {
      startDate: totals.startDate || '',
      endDate: totals.endDate || '',
    },
    metrics: {
      totalOrders,
      revenue,
      totalItems: Number(totals.totalItems || 0),
      averageOrderValue: validOrders ? Math.round(revenue / validOrders) : 0,
      cancelledOrders: Number(totals.cancelledOrders || 0),
    },
    dailySales: dailyRows.map((row) => ({
      date: row.date,
      revenue: Number(row.revenue),
      orders: Number(row.orders),
      items: Number(row.items),
    })),
    hourlySales: hourlyRows.map((row) => ({
      hour: Number(row.hour),
      orders: Number(row.orders),
      revenue: Number(row.revenue),
    })),
    statuses: statusRows.map((row) => ({
      status: row.status,
      orders: Number(row.orders),
    })),
    topMenus: menuRows.map((row) => ({
      name: row.name,
      category: row.category || '',
      qty: Number(row.qty),
      revenue: Number(row.revenue),
      orders: Number(row.orders),
    })),
    preferences,
  };
}

function formatRupiahForInsight(value) {
  return `Rp${Number(value).toLocaleString('id-ID')}`;
}
