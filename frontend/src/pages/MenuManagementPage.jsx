import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { CHICKEN_STOCK_FIELDS } from '../constants/domain.js';
import { menuApi } from '../services/api.js';
import { isChickenMenu, isGeneralStockMenu } from '../utils/chicken.js';
import { VALID_MENU_CATEGORIES, validateMenuInput } from '../utils/validation.js';
import { AlertBanner, Button } from '../components/atoms/index.js';
import { PageHeader, SearchInput } from '../components/molecules/index.js';
import { MenuCatalogTable, MenuFormModal } from '../components/organisms/index.js';

const EMPTY_FORM = {
  name: '',
  category: 'Makanan',
  price: '',
  description: '',
  available: true,
  stokUmum: 0,
  stokDada: 0,
  stokPahaBawah: 0,
  stokSayap: 0,
  stokPahaAtas: 0,
};

function pickStockFields(source, chickenEnabled, generalEnabled) {
  return Object.fromEntries(
    [
      ...CHICKEN_STOCK_FIELDS.map((field) => [field, chickenEnabled ? source[field] : 0]),
      ['stokUmum', generalEnabled ? source.stokUmum : 0],
    ]
  );
}

export default function MenuManagementPage({ initialMenus = [], initialModalOpen = false } = {}) {
  const [menus, setMenus] = useState(initialMenus);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(initialModalOpen);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lastTriggerRef = useRef(null);
  const handleCloseModal = useCallback(() => setModalOpen(false), []);

  async function refresh() {
    const list = await menuApi.list();
    setMenus(list);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err.message || 'Gagal mengambil data menu.'));
  }, []);

  function openCreate(e) {
    lastTriggerRef.current = e?.currentTarget || null;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setError('');
    setModalOpen(true);
  }

  function openEdit(menu, e) {
    lastTriggerRef.current = e?.currentTarget || null;
    setEditingId(menu.id);
    setForm({
      name: menu.name,
      category: menu.category,
      price: String(menu.price),
      description: menu.description || '',
      available: menu.available,
      ...pickStockFields(menu, isChickenMenu(menu), isGeneralStockMenu(menu)),
    });
    setFieldErrors({});
    setError('');
    setModalOpen(true);
  }

  function handleChangeForm(nextForm, changedField) {
    setForm(nextForm);
    if (changedField && fieldErrors[changedField]) {
      setFieldErrors((prev) => ({ ...prev, [changedField]: '' }));
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    const chickenStock = isChickenMenu(form);
    const generalStock = isGeneralStockMenu(form);
    const stock = pickStockFields(form, chickenStock, generalStock);
    const validation = validateMenuInput(
      {
        name: form.name,
        category: form.category,
        price: form.price,
        description: form.description,
        ...stock,
      },
      { isPartial: false }
    );
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setError(validation.message);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        description: form.description,
        available: form.available,
        stokUmum: Number(stock.stokUmum),
        ...Object.fromEntries(CHICKEN_STOCK_FIELDS.map((field) => [field, Number(stock[field])])),
      };
      if (editingId) {
        await menuApi.update(editingId, payload);
      } else {
        await menuApi.create(payload);
      }
      setModalOpen(false);
      await refresh();
    } catch (err) {
      if (err.errors) setFieldErrors(err.errors);
      setError(err.message || 'Gagal menyimpan menu.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAvailable(menu) {
    setError('');
    try {
      await menuApi.update(menu.id, { available: !menu.available });
      await refresh();
    } catch (err) {
      setError(err.message || 'Gagal mengubah status menu.');
    }
  }

  async function handleDelete(menu) {
    if (!window.confirm(`Hapus menu "${menu.name}"?`)) return;
    setError('');
    try {
      await menuApi.remove(menu.id);
      await refresh();
    } catch (err) {
      setError(err.message || 'Gagal menghapus menu.');
    }
  }

  const filtered = menus.filter((m) =>
    m.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengelolaan Menu"
        subtitle="Tambah menu, ubah harga, kelola stok menu atau stok ayam, atur ketersediaan, atau hapus menu warung."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah Menu
          </Button>
        }
      />

      <SearchInput
        id="menu-search"
        label="Cari nama menu"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Cari nama menu..."
      />

      {error && !modalOpen && <AlertBanner message={error} size="sm" />}

      <MenuCatalogTable
        menus={filtered}
        onToggleAvailable={handleToggleAvailable}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <MenuFormModal
        open={modalOpen}
        editingId={editingId}
        form={form}
        fieldErrors={fieldErrors}
        error={error}
        saving={saving}
        categories={VALID_MENU_CATEGORIES}
        triggerRef={lastTriggerRef}
        onChangeForm={handleChangeForm}
        onSave={handleSave}
        onClose={handleCloseModal}
      />
    </div>
  );
}
