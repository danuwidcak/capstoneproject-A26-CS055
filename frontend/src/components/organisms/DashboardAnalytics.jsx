import { Ban, Clock3, ReceiptText, TrendingUp } from 'lucide-react';
import Card from '../atoms/Card.jsx';
import Button from '../atoms/Button.jsx';
import { MetricCard } from '../molecules/index.js';
import { formatRupiah, formatShortDate } from '../../utils/format.js';

export default function DashboardAnalytics({ data, loading = false, error = '', onRetry }) {
  if (loading) {
    return <p role="status" className="text-sm text-[#6B5E54]">Memuat analisis penjualan...</p>;
  }

  if (!data) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-900">{error || 'Analisis penjualan gagal dimuat.'}</p>
        <Button className="mt-3" onClick={onRetry}>Coba Lagi</Button>
      </div>
    );
  }

  const { metrics, dailyRevenue, topMenus, insights, period } = data;
  const maxDailyRevenue = Math.max(...dailyRevenue.map((day) => day.revenue), 1);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[#1F1915]">Dashboard Analitik</h2>
        <p className="mt-1 text-xs text-[#6B5E54]">
          Analisis transaksi 7 hari terakhir ({formatShortDate(period.startDate)} - {formatShortDate(period.endDate)}). Pesanan dibatalkan tidak dihitung sebagai pendapatan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={TrendingUp}
          label="Pendapatan Bersih"
          value={formatRupiah(metrics.netRevenue)}
          sub={`${metrics.validTransactions} transaksi valid`}
          accent="text-[#C84B24]"
        />
        <MetricCard
          icon={ReceiptText}
          label="Rata-rata Nilai Transaksi"
          value={formatRupiah(metrics.averageOrderValue)}
          sub="Per transaksi valid"
        />
        <MetricCard
          icon={Ban}
          label="Tingkat Pembatalan"
          value={`${metrics.cancellationRate}%`}
          sub={`${metrics.cancelledTransactions} dari ${metrics.totalTransactions} pesanan`}
        />
        <MetricCard
          icon={Clock3}
          label="Jam Pesanan Teramai"
          value={metrics.peakHour || 'Belum ada data'}
          sub={metrics.peakHour ? `${metrics.peakHourOrders} pesanan valid` : 'Berdasarkan jumlah pesanan valid'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card as="section" padding="md" className="lg:col-span-6">
          <h3 className="text-sm font-bold text-[#1F1915]">Pendapatan Menurut Hari</h3>
          <p className="mb-4 mt-1 text-xs text-[#6B5E54]">Akumulasi pendapatan dari pesanan valid setiap hari.</p>
          <div className="grid h-44 grid-cols-7 items-end gap-1.5 pt-4 sm:gap-3" role="list" aria-label="Pendapatan harian selama 7 hari">
            {dailyRevenue.map((day) => {
              const height = day.revenue > 0
                ? Math.max(Math.round((day.revenue / maxDailyRevenue) * 100), 8)
                : 2;
              const label = day.revenue > 0 ? `${Math.round(day.revenue / 1000)}rb` : '0';
              return (
                <div key={day.date} role="listitem" className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
                  <span className="text-[10px] font-medium text-[#6B5E54]">{label}</span>
                  <div
                    className="w-full max-w-9 rounded-t bg-[#C84B24] motion-reduce:transition-none"
                    style={{ height: `${height}%` }}
                    title={`${formatShortDate(day.date)}: ${formatRupiah(day.revenue)}`}
                  />
                  <span className="text-[10px] text-[#6B5E54]">{formatShortDate(day.date)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card as="section" padding="md" className="lg:col-span-6">
          <h3 className="text-sm font-bold text-[#1F1915]">Menu Penyumbang Pendapatan</h3>
          <p className="mb-4 mt-1 text-xs text-[#6B5E54]">Diurutkan berdasarkan pendapatan dari menu yang terjual.</p>
          {topMenus.length ? (
            <ol className="space-y-3">
              {topMenus.map((menu, index) => (
                <li key={menu.name} className="flex min-w-0 items-start gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FAF1EA] text-xs font-bold text-[#A93B19]">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="break-words text-sm font-semibold text-[#1F1915]">{menu.name}</span>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-[#1F1915]">{formatRupiah(menu.revenue)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6B5E54]">{menu.qty} porsi</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-[#6B5E54]">Belum ada data penjualan.</p>
          )}
        </Card>
      </div>

      <Card as="section" padding="md">
        <h3 className="mb-3 text-sm font-bold text-[#1F1915]">Insight dan Rekomendasi</h3>
        <ul className="space-y-2">
          {insights.map((insight) => (
            <li key={insight} className="text-sm leading-relaxed text-[#352C26]">{insight}</li>
          ))}
        </ul>
      </Card>

      <Card as="section" padding="md">
        <h3 className="mb-3 text-sm font-bold text-[#1F1915]">Definisi KPI</h3>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-[#1F1915]">Pendapatan bersih</dt>
            <dd className="mt-0.5 text-[#6B5E54]">Jumlah nilai pesanan selain yang berstatus dibatalkan.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#1F1915]">Rata-rata nilai transaksi</dt>
            <dd className="mt-0.5 text-[#6B5E54]">Pendapatan bersih dibagi jumlah transaksi valid.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#1F1915]">Tingkat pembatalan</dt>
            <dd className="mt-0.5 text-[#6B5E54]">Jumlah pesanan batal dibagi seluruh pesanan, dikali 100%.</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#1F1915]">Jam pesanan teramai</dt>
            <dd className="mt-0.5 text-[#6B5E54]">Jam WIB dengan jumlah pesanan valid terbanyak dalam periode.</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}