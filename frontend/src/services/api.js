import { CHICKEN_PARTS } from '../constants/domain.js';
import {
  getChickenPart,
  isChickenMenu,
  isGeneralStockMenu,
  normalizeMenuStock,
  normalizeStockValue,
} from '../utils/chicken.js';
import { calculateOrderTotals } from '../utils/format.js';
import { JWT_TTL_SECONDS, createJwt, parseJwt, verifyJwt } from '../utils/jwt.js';
import {
  validateCustomerOrderInput,
  validateLoginInput,
  validateMenuInput,
  validateTrackCode,
} from '../utils/validation.js';
import { SEED_MENUS, SEED_ORDERS } from './seedData.js';
import { analyticsSnapshot } from '../data-science/analyticsSnapshot.js';
import {
  STORAGE_KEYS,
  clearAllSessionStores,
  clearLegacyLocalSession,
  getSessionStore,
  loadStore,
  saveStore,
} from './storage.js';

export { STORAGE_KEYS };

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const USE_MOCK = !API_BASE_URL;

// Ambil dan normalisasi hanya field stok ayam yang dikirim (undefined = tidak diubah).
function pickStockFields(source = {}) {
  const picked = {};
  if (source.stokUmum !== undefined) {
    picked.stokUmum = normalizeStockValue(source.stokUmum, 'Stok menu');
  }
  for (const part of CHICKEN_PARTS) {
    if (source[part.stockField] !== undefined) {
      picked[part.stockField] = normalizeStockValue(
        source[part.stockField],
        `Stok ayam ${part.label.toLowerCase()}`
      );
    }
  }
  return picked;
}

function saveJwtSession(token, userFallback = null) {
  const parsed = parseJwt(token);
  const payload = parsed?.payload || {};
  const user = userFallback || {
    name: payload.name || 'Pemilik Warung Mak Nyus',
    email: payload.email || 'pemilik@maknyus.id',
    role: payload.role || 'owner',
  };
  const iat = payload.iat || Math.floor(Date.now() / 1000);
  const exp = payload.exp || iat + JWT_TTL_SECONDS;
  const session = {
    token,
    user,
    iat,
    exp,
    expiresAt: exp * 1000,
  };
  try {
    const store = getSessionStore();
    if (store) {
      store.setItem(STORAGE_KEYS.JWT_TOKEN, token);
      store.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota or SSR access errors.
  }
  return session;
}

async function request(path, options = {}) {
  const session = authApi.getSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Permintaan gagal (${res.status})`);
    if (data.errors) error.errors = data.errors;
    throw error;
  }
  return data;
}

export const isMockMode = USE_MOCK;

export const authApi = {
  verifyToken(token, nowMs = Date.now()) {
    return verifyJwt(token, { nowMs, verifySignature: USE_MOCK });
  },

  getSession(nowMs = Date.now()) {
    try {
      const store = getSessionStore();
      if (!store) return null;

      if (typeof sessionStorage !== 'undefined' && store === sessionStorage) {
        clearLegacyLocalSession();
      }

      const rawToken = store.getItem(STORAGE_KEYS.JWT_TOKEN);
      const rawSession = store.getItem(STORAGE_KEYS.SESSION);
      const parsedSession = rawSession ? JSON.parse(rawSession) : null;
      const candidateToken = rawToken || parsedSession?.token || '';

      if (!candidateToken) {
        if (rawSession) this.logout();
        return null;
      }

      const check = this.verifyToken(candidateToken, nowMs);
      if (!check.valid) {
        this.logout();
        return null;
      }

      const payload = check.payload;
      const user = parsedSession?.user || {
        name: payload.name || 'Pemilik Warung Mak Nyus',
        email: payload.email || 'pemilik@maknyus.id',
        role: payload.role || 'owner',
      };

      return {
        token: candidateToken,
        user,
        iat: payload.iat,
        exp: payload.exp,
        expiresAt: payload.exp * 1000,
        remainingSeconds: check.remainingSeconds,
      };
    } catch {
      this.logout();
      return null;
    }
  },

  async login(email, password, { ttlSeconds = JWT_TTL_SECONDS, nowMs = Date.now() } = {}) {
    const validation = validateLoginInput({ email, password });
    if (!validation.valid) {
      const err = new Error(validation.message);
      err.errors = validation.errors;
      throw err;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!USE_MOCK) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const parsedBackend = data?.token ? parseJwt(data.token) : null;
      const hasValidExp = Number.isFinite(Number(parsedBackend?.payload?.exp));
      const backendToken =
        parsedBackend && hasValidExp
          ? data.token
          : createJwt(
              {
                sub: data?.user?.id || parsedBackend?.payload?.sub || 'owner-1',
                email: data?.user?.email || parsedBackend?.payload?.email || cleanEmail,
                name: data?.user?.name || parsedBackend?.payload?.name || 'Pemilik Warung Mak Nyus',
                role: data?.user?.role || parsedBackend?.payload?.role || 'owner',
              },
              { ttlSeconds, nowMs }
            );
      return saveJwtSession(backendToken, data?.user);
    }

    // shortcut: kredensial demo lokal untuk pengujian MVP, menggunakan JWT HS256 dengan limit 1 hari (86400 detik)
    if (cleanEmail === 'pemilik@maknyus.id' && password === 'maknyus2026') {
      const user = {
        name: 'Pemilik Warung Mak Nyus',
        email: 'pemilik@maknyus.id',
        role: 'owner',
      };
      const token = createJwt({ sub: 'owner-1', ...user }, { ttlSeconds, nowMs });
      return saveJwtSession(token, user);
    }

    throw new Error('Email atau kata sandi salah. Periksa kembali akun pemilik Anda.');
  },

  logout() {
    clearAllSessionStores();
  },
};

export const menuApi = {
  async list() {
    if (!USE_MOCK) {
      const menus = await request('/menus');
      return Array.isArray(menus) ? menus.map(normalizeMenuStock) : menus;
    }
    return loadStore(STORAGE_KEYS.MENUS, SEED_MENUS).map(normalizeMenuStock);
  },

  async create(payload) {
    const validation = validateMenuInput(payload, { isPartial: false });
    if (!validation.valid) {
      const err = new Error(validation.message);
      err.errors = validation.errors;
      throw err;
    }

    const name = payload.name.trim();
    const price = Number(payload.price);
    const stock = pickStockFields(payload);

    if (!USE_MOCK) {
      return request('/menus', {
        method: 'POST',
        body: JSON.stringify({ ...payload, ...stock }),
      });
    }
    const menus = loadStore(STORAGE_KEYS.MENUS, SEED_MENUS);
    const created = normalizeMenuStock({
      id: `m-${Date.now()}`,
      name,
      category: payload.category || 'Makanan',
      price,
      available: payload.available ?? true,
      description: payload.description?.trim() || '',
      ...stock,
    });
    const next = [created, ...menus];
    saveStore(STORAGE_KEYS.MENUS, next);
    return created;
  },

  async update(id, patch) {
    const validation = validateMenuInput(patch, { isPartial: true });
    if (!validation.valid) {
      const err = new Error(validation.message);
      err.errors = validation.errors;
      throw err;
    }

    const normalizedPatch = { ...patch, ...pickStockFields(patch) };

    if (!USE_MOCK) {
      return request(`/menus/${id}`, { method: 'PUT', body: JSON.stringify(normalizedPatch) });
    }
    const menus = loadStore(STORAGE_KEYS.MENUS, SEED_MENUS);
    const next = menus.map((m) =>
      m.id === id
        ? normalizeMenuStock({
            ...m,
            ...normalizedPatch,
            name: patch.name !== undefined ? patch.name.trim() : m.name,
            description: patch.description !== undefined ? patch.description.trim() : m.description,
            price: patch.price !== undefined ? Number(patch.price) : m.price,
          })
        : m
    );
    saveStore(STORAGE_KEYS.MENUS, next);
    return next.find((m) => m.id === id);
  },

  async remove(id) {
    if (!USE_MOCK) {
      return request(`/menus/${id}`, { method: 'DELETE' });
    }
    const menus = loadStore(STORAGE_KEYS.MENUS, SEED_MENUS);
    saveStore(
      STORAGE_KEYS.MENUS,
      menus.filter((m) => m.id !== id)
    );
    return { ok: true };
  },
};

export const orderApi = {
  async list() {
    if (!USE_MOCK) return request('/orders');
    const orders = loadStore(STORAGE_KEYS.ORDERS, SEED_ORDERS);
    return orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  async getByCode(code) {
    const validation = validateTrackCode(code);
    if (!validation.valid) {
      const err = new Error(validation.message);
      err.errors = validation.errors;
      throw err;
    }
    const clean = validation.normalizedCode;
    if (!USE_MOCK) return request(`/orders/code/${encodeURIComponent(clean)}`);
    const orders = loadStore(STORAGE_KEYS.ORDERS, SEED_ORDERS);
    const found = orders.find((o) => o.code.toUpperCase() === clean);
    if (!found) throw new Error(`Pesanan dengan kode ${clean} tidak ditemukan.`);
    return found;
  },

  async create({ customerName, notes = '', items }) {
    const validation = validateCustomerOrderInput({ customerName, notes, items });
    if (!validation.valid) {
      const err = new Error(validation.message);
      err.errors = validation.errors;
      throw err;
    }

    // cartKey hanya dipakai di sisi UI untuk membedakan baris kustomisasi, tidak dikirim ke API.
    const cleanItems = items.map(({ cartKey: _cartKey, ...item }) => item);
    const { items: normalizedItems, totalItems, totalAmount } = calculateOrderTotals(cleanItems);

    if (!USE_MOCK) {
      // Backend wajib memvalidasi dan mengurangi stok ayam secara transaksional di POST /orders.
      return request('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: customerName.trim(),
          notes: notes.trim(),
          items: normalizedItems,
          totalItems,
          totalAmount,
        }),
      });
    }

    const menus = loadStore(STORAGE_KEYS.MENUS, SEED_MENUS).map(normalizeMenuStock);
    const requestedStock = new Map();

    // Periksa menu, status ketersediaan, dan bagian ayam untuk setiap item.
    for (const item of normalizedItems) {
      const menu = menus.find((entry) => String(entry.id) === String(item.menuId));
      if (!menu) {
        throw new Error(`Menu ${item.name || ''} tidak ditemukan. Muat ulang halaman dan coba lagi.`);
      }
      if (!menu.available) {
        throw new Error(`Menu ${menu.name} sedang tidak tersedia.`);
      }

      if (isChickenMenu(menu)) {
        const part = getChickenPart(item.options?.chickenPart);
        if (!part) {
          throw new Error(`Pilih bagian ayam untuk menu ${menu.name}.`);
        }

        const key = `${menu.id}::${part.stockField}`;
        const current = requestedStock.get(key) || {
          menuId: menu.id,
          field: part.stockField,
          label: part.label.toLowerCase(),
          qty: 0,
        };
        current.qty += item.qty;
        requestedStock.set(key, current);
      } else if (isGeneralStockMenu(menu)) {
        const key = `${menu.id}::stokUmum`;
        const current = requestedStock.get(key) || {
          menuId: menu.id,
          field: 'stokUmum',
          label: 'menu',
          qty: 0,
        };
        current.qty += item.qty;
        requestedStock.set(key, current);
      }
    }

    for (const need of requestedStock.values()) {
      const menu = menus.find((entry) => entry.id === need.menuId);
      const availableStock = Number(menu?.[need.field]) || 0;
      if (need.qty > availableStock) {
        const stockLabel = need.label === 'menu' ? 'Stok menu' : `Stok ayam ${need.label}`;
        throw new Error(`${stockLabel} untuk ${menu.name} tidak mencukupi. ` +
          `Stok tersedia ${availableStock}, sedangkan pesanan membutuhkan ${need.qty}.`);
      }
    }

    // Kurangi stok hanya setelah seluruh item lolos validasi.
    const updatedMenus = menus.map((menu) => {
      const updated = { ...menu };
      for (const need of requestedStock.values()) {
        if (need.menuId === menu.id) {
          updated[need.field] = Number(updated[need.field] || 0) - need.qty;
        }
      }
      return updated;
    });

    const orders = loadStore(STORAGE_KEYS.ORDERS, SEED_ORDERS);
    const nextNum = 1001 + orders.length;
    const created = {
      id: `ord-${Date.now()}`,
      code: `PK-${nextNum}`,
      customerName: customerName.trim(),
      notes: notes.trim(),
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
      items: normalizedItems,
      totalItems,
      totalAmount,
    };

    // Simpan stok dan pesanan. Jika penyimpanan pesanan gagal, kembalikan stok awal.
    saveStore(STORAGE_KEYS.MENUS, updatedMenus);
    try {
      saveStore(STORAGE_KEYS.ORDERS, [created, ...orders]);
    } catch (error) {
      saveStore(STORAGE_KEYS.MENUS, menus);
      throw error;
    }

    return created;
  },

  async updateStatus(id, status) {
    if (!USE_MOCK) {
      return request(`/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    }
    const orders = loadStore(STORAGE_KEYS.ORDERS, SEED_ORDERS);
    const next = orders.map((o) => (o.id === id ? { ...o, status } : o));
    saveStore(STORAGE_KEYS.ORDERS, next);
    return next.find((o) => o.id === id);
  },
};

export const reportApi = {
  async getDataScienceAnalytics() {
    if (!USE_MOCK) return request('/reports/data-science');
    return analyticsSnapshot;
  },

  async getDashboardAnalytics() {
    if (!USE_MOCK) return request('/reports/analytics');

    const orders = await orderApi.list();
    const today = new Date();
    const endDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - 6);
    const toDateKey = (date) => date.toISOString().slice(0, 10);
    const periodStart = toDateKey(startDate);
    const periodEnd = toDateKey(endDate);
    const periodOrders = orders.filter((order) => {
      const date = order.createdAt.slice(0, 10);
      return date >= periodStart && date <= periodEnd;
    });
    const validOrders = periodOrders.filter((order) => order.status !== 'Dibatalkan');
    const cancelledTransactions = periodOrders.length - validOrders.length;
    const netRevenue = validOrders.reduce((sum, order) => sum + order.totalAmount, 0);

    const menuMap = new Map();
    const hourMap = new Map();
    for (const order of validOrders) {
      const hour = (new Date(order.createdAt).getUTCHours() + 7) % 24;
      hourMap.set(hour, (hourMap.get(hour) || 0) + 1);
      for (const item of order.items) {
        const current = menuMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
        current.qty += item.qty;
        current.revenue += item.subtotal;
        menuMap.set(item.name, current);
      }
    }

    const topMenus = [...menuMap.values()]
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .slice(0, 5);
    const peakEntry = [...hourMap.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    const cancellationRate = periodOrders.length
      ? Math.round((cancelledTransactions / periodOrders.length) * 1000) / 10
      : 0;
    const dailyMap = new Map();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(endDate);
      day.setUTCDate(day.getUTCDate() - offset);
      const date = toDateKey(day);
      dailyMap.set(date, { date, revenue: 0 });
    }
    for (const order of validOrders) {
      const date = order.createdAt.slice(0, 10);
      const entry = dailyMap.get(date);
      if (entry) entry.revenue += order.totalAmount;
    }

    const insights = [];
    if (topMenus[0]) {
      const share = netRevenue ? Math.round((topMenus[0].revenue / netRevenue) * 100) : 0;
      insights.push(
        `Kontributor utama: ${topMenus[0].name} mencatat Rp${topMenus[0].revenue.toLocaleString('id-ID')} (${share}% pendapatan) dari ${topMenus[0].qty} porsi. Jaga ketersediaan stok dan evaluasi peluang bundling.`
      );
    }
    if (cancellationRate > 0) {
      insights.push(
        `Pembatalan: tingkat pembatalan ${cancellationRate}% (${cancelledTransactions} dari ${periodOrders.length} pesanan). Tinjau alur konfirmasi dan catat alasan pembatalan.`
      );
    } else if (periodOrders.length > 0) {
      insights.push('Tidak ada pesanan yang dibatalkan dalam periode ini. Pertahankan kejelasan informasi menu dan konfirmasi pesanan.');
    }
    if (peakEntry) {
      insights.push(
        `Jam ramai: pesanan valid paling banyak tercatat sekitar pukul ${String(peakEntry[0]).padStart(2, '0')}:00 WIB. Sesuaikan persiapan stok dan kapasitas layanan menjelang jam tersebut.`
      );
    }
    if (periodOrders.length === 0) {
      insights.push('Belum ada transaksi dalam 7 hari terakhir. Insight akan muncul setelah pesanan mulai tercatat.');
    }

    return {
      period: { startDate: periodStart, endDate: periodEnd },
      metrics: {
        netRevenue,
        validTransactions: validOrders.length,
        totalTransactions: periodOrders.length,
        cancelledTransactions,
        averageOrderValue: validOrders.length ? Math.round(netRevenue / validOrders.length) : 0,
        cancellationRate,
        peakHour: peakEntry ? `${String(peakEntry[0]).padStart(2, '0')}:00` : null,
        peakHourOrders: peakEntry?.[1] || 0,
      },
      dailyRevenue: [...dailyMap.values()],
      topMenus,
      insights,
    };
  },

  async getDashboardSummary() {
    if (!USE_MOCK) return request('/reports/summary');
    const orders = await orderApi.list();
    const validOrders = orders.filter((o) => o.status !== 'Dibatalkan');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalTransactions = validOrders.length;
    const activeOrders = orders.filter((o) => o.status === 'Menunggu' || o.status === 'Diproses').length;

    const menuCounts = new Map();
    for (const order of validOrders) {
      for (const item of order.items) {
        const current = menuCounts.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
        current.qty += item.qty;
        current.revenue += item.subtotal;
        menuCounts.set(item.name, current);
      }
    }

    const topMenus = [...menuCounts.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

    const dailyMap = new Map();
    for (let i = 4; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key, revenue: 0, count: 0 });
    }
    for (const order of validOrders) {
      const key = order.createdAt.slice(0, 10);
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.revenue += order.totalAmount;
        entry.count += 1;
      }
    }

    return {
      totalRevenue,
      totalTransactions,
      activeOrders,
      topMenus,
      dailySales: [...dailyMap.values()],
    };
  },

  async getAiInsights({ simulateError = false } = {}) {
    if (simulateError) {
      throw new Error('Layanan AI sedang tidak tersedia. Menampilkan ringkasan statistik standar.');
    }
    if (!USE_MOCK) return request('/reports/ai/insights');
    const summary = await reportApi.getDashboardSummary();
    if (summary.totalTransactions === 0) {
      return {
        summary: 'Belum ada data transaksi yang cukup untuk dianalisis.',
        recommendations: ['Catat beberapa pesanan terlebih dahulu agar AI dapat menyusun insight penjualan.'],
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
  },
};
