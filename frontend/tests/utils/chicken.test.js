import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeOrderOptions,
  getGeneralRemainingStock,
  getMenuRemainingStock,
  getRemainingPartStock,
  isGeneralStockMenu,
  isChickenMenu,
  normalizeMenuStock,
  normalizeStockValue,
} from '../../src/utils/chicken.js';

const MENU = {
  id: 'm1',
  category: 'Makanan',
  stokDada: 3,
  stokPahaBawah: 1,
  stokSayap: 0,
  stokPahaAtas: 2,
};

test('menu Makanan ayam ditentukan dari nama, sedangkan menu Paket tetap memakai stok ayam', () => {
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Ayam Geprek' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Chicken Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'ChickenKatsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Dori Katsu' }), false);
  assert.equal(isGeneralStockMenu({ category: 'Makanan', name: 'Dori Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Paket' }), true);
  assert.equal(isChickenMenu({ category: 'Minuman' }), false);
  assert.equal(isChickenMenu(undefined), false);
});

test('stok umum berkurang sesuai jumlah menu yang sudah berada di keranjang', () => {
  const menu = { id: 'm-dori', category: 'Makanan', name: 'Dori Katsu', stokUmum: 5 };
  assert.equal(getGeneralRemainingStock(menu, [{ menuId: 'm-dori', qty: 2 }]), 3);
  assert.equal(getGeneralRemainingStock(menu, [{ menuId: 'm-other', qty: 4 }]), 5);
});

test('sisa stok dikurangi qty di keranjang untuk menu dan bagian ayam yang sama', () => {
  const cartItems = [
    { menuId: 'm1', qty: 2, options: { chickenPart: 'dada' } },
    { menuId: 'm1', qty: 1, options: { chickenPart: 'dada', timun: 'tidak' } },
    { menuId: 'm2', qty: 9, options: { chickenPart: 'dada' } },
  ];
  assert.equal(getRemainingPartStock(MENU, 'dada', cartItems), 0);
  assert.equal(getRemainingPartStock(MENU, 'pahaAtas', cartItems), 2);
  assert.equal(getMenuRemainingStock(MENU, cartItems), 0 + 1 + 0 + 2);
});

test('normalizeStockValue menolak nilai bukan bilangan bulat >= 0, normalizeMenuStock mengisi default 0', () => {
  assert.equal(normalizeStockValue('5'), 5);
  assert.equal(normalizeStockValue(undefined), 0);
  assert.throws(() => normalizeStockValue(-1, 'Stok ayam dada'), /Stok ayam dada harus berupa bilangan bulat minimal 0/);
  assert.throws(() => normalizeStockValue(1.5));
  assert.throws(() => normalizeStockValue(''));

  const normalized = normalizeMenuStock({ id: 'x', stokDada: '4', stokSayap: -2 });
  assert.equal(normalized.stokUmum, 0);
  assert.equal(normalized.stokDada, 4);
  assert.equal(normalized.stokSayap, 0);
  assert.equal(normalized.stokPahaBawah, 0);
  assert.equal(normalized.stokPahaAtas, 0);
});

test('describeOrderOptions merangkum pilihan kustomisasi dan aman untuk opsi kosong', () => {
  assert.equal(describeOrderOptions(undefined), '');
  assert.equal(describeOrderOptions({}), '');
  assert.equal(
    describeOrderOptions({
      chickenPart: 'pahaBawah',
      timun: 'tidak',
      nasiDicetak: 'ya',
      jenisNasi: 'daun-jeruk',
    }),
    'Ayam paha bawah • Tanpa timun • Nasi dicetak • Nasi daun jeruk'
  );
});
