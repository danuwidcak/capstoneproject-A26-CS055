import {
  CHICKEN_MENU_CATEGORIES,
  CHICKEN_PARTS,
  CHICKEN_STOCK_FIELDS,
} from '../constants/domain.js';

export function isChickenMenu(menu) {
  return CHICKEN_MENU_CATEGORIES.includes(menu?.category);
}

export function getChickenPart(partValue) {
  return CHICKEN_PARTS.find((part) => part.value === partValue) || null;
}

export function getPartStock(menu, partValue) {
  const part = getChickenPart(partValue);
  if (!part) return 0;
  return Math.max(0, Number(menu?.[part.stockField]) || 0);
}

export function normalizeStockValue(value, label = 'Stok ayam') {
  const number = Number(value ?? 0);
  if (value === '' || value === null || !Number.isInteger(number) || number < 0) {
    throw new Error(`${label} harus berupa bilangan bulat minimal 0.`);
  }
  return number;
}

export function normalizeMenuStock(menu) {
  const normalized = { ...menu };
  for (const field of CHICKEN_STOCK_FIELDS) {
    normalized[field] = Math.max(0, Number(menu?.[field]) || 0);
  }
  return normalized;
}

// Jumlah porsi di keranjang untuk satu menu dan satu bagian ayam.
export function getCartPartQty(cartItems = [], menuId, partValue) {
  return cartItems.reduce((sum, item) => {
    if (item.menuId === menuId && item.options?.chickenPart === partValue) {
      return sum + item.qty;
    }
    return sum;
  }, 0);
}

export function getRemainingPartStock(menu, partValue, cartItems = []) {
  return Math.max(0, getPartStock(menu, partValue) - getCartPartQty(cartItems, menu?.id, partValue));
}

export function getMenuRemainingStock(menu, cartItems = []) {
  return CHICKEN_PARTS.reduce(
    (sum, part) => sum + getRemainingPartStock(menu, part.value, cartItems),
    0
  );
}

export function describeOrderOptions(options = {}) {
  if (!options) return '';
  const details = [];

  const part = getChickenPart(options.chickenPart);
  if (part) details.push(`Ayam ${part.label.toLowerCase()}`);
  if (options.timun) details.push(options.timun === 'ya' ? 'Pakai timun' : 'Tanpa timun');
  if (options.nasiDicetak) {
    details.push(options.nasiDicetak === 'ya' ? 'Nasi dicetak' : 'Nasi tidak dicetak');
  }
  if (options.jenisNasi) {
    details.push(options.jenisNasi === 'daun-jeruk' ? 'Nasi daun jeruk' : 'Nasi putih');
  }

  return details.join(' • ');
}
