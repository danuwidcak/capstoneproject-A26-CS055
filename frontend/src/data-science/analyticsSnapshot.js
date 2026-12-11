import kpiCsv from '../../../data-science/outputs/dashboard_kpi.csv?raw';
import statusCsv from '../../../data-science/outputs/dashboard_status.csv?raw';
import menuCsv from '../../../data-science/outputs/dashboard_performa_menu.csv?raw';
import dailyCsv from '../../../data-science/outputs/dashboard_tren_harian.csv?raw';
import hourlyCsv from '../../../data-science/outputs/dashboard_tren_jam.csv?raw';
import chickenCsv from '../../../data-science/outputs/dashboard_preferensi_ayam.csv?raw';
import riceCsv from '../../../data-science/outputs/dashboard_preferensi_nasi.csv?raw';
import sambalCsv from '../../../data-science/outputs/dashboard_preferensi_sambal.csv?raw';

function parseCsvRow(row) {
  const fields = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];
    if (character === '"' && quoted && row[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      fields.push(value);
      value = '';
    } else {
      value += character;
    }
  }
  fields.push(value);
  return fields;
}

function readCsv(csv) {
  const [headerLine, ...lines] = csv.trim().split(/\r?\n/);
  const headers = parseCsvRow(headerLine);
  return lines.filter(Boolean).map((line) => {
    const values = parseCsvRow(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']));
  });
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const kpis = new Map(readCsv(kpiCsv).map((row) => [row.KPI, number(row.Nilai)]));
const dailySales = readCsv(dailyCsv).map((row) => ({
  date: row.tanggal_wib,
  revenue: number(row.total_penjualan),
  orders: number(row.total_pesanan),
  items: number(row.total_item),
}));

export const analyticsSnapshot = {
  period: {
    startDate: dailySales[0]?.date || '',
    endDate: dailySales.at(-1)?.date || '',
  },
  metrics: {
    totalOrders: kpis.get('Total Pesanan') || 0,
    revenue: kpis.get('Total Penjualan Dibayar') || 0,
    totalItems: kpis.get('Total Item Terjual') || 0,
    averageOrderValue: kpis.get('Average Order Value') || 0,
    cancelledOrders: kpis.get('Pesanan Dibatalkan') || 0,
  },
  dailySales,
  hourlySales: readCsv(hourlyCsv).map((row) => ({
    hour: number(row.jam_wib),
    orders: number(row.total_pesanan),
    revenue: number(row.total_penjualan),
  })),
  statuses: readCsv(statusCsv).map((row) => ({
    status: row['Status Pesanan'],
    orders: number(row['Jumlah Pesanan']),
  })),
  topMenus: readCsv(menuCsv).map((row) => ({
    name: row.menu_name,
    category: row.kategori,
    qty: number(row.total_terjual),
    revenue: number(row.total_penjualan),
    orders: number(row.jumlah_pesanan),
  })),
  preferences: [
    {
      title: 'Bagian Ayam',
      items: readCsv(chickenCsv).map((row) => ({ label: row.bagian_ayam, qty: number(row.total_terjual) })),
    },
    {
      title: 'Jenis Nasi',
      items: readCsv(riceCsv).map((row) => ({ label: row.jenis_nasi, qty: number(row.total_terjual) })),
    },
    {
      title: 'Pilihan Sambal',
      items: readCsv(sambalCsv).map((row) => ({ label: row.sambal, qty: number(row.total_terjual) })),
    },
  ],
};
