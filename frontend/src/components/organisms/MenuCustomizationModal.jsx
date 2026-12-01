import { CHICKEN_PARTS, ORDER_CUSTOMIZATION_GROUPS } from '../../constants/domain.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import Button from '../atoms/Button.jsx';
import ModalDialog from '../molecules/ModalDialog.jsx';
import OptionRadioGroup from '../molecules/OptionRadioGroup.jsx';

export default function MenuCustomizationModal({
  open,
  menu,
  customization,
  remainingByPart = {},
  error = '',
  triggerRef,
  onChange,
  onConfirm,
  onClose,
}) {
  if (!menu) return null;

  const selectedRemaining = remainingByPart[customization.chickenPart] ?? 0;
  const partOptions = CHICKEN_PARTS.map((part) => {
    const remaining = remainingByPart[part.value] ?? 0;
    return {
      value: part.value,
      label: part.label,
      hint: `${remaining} potong tersedia`,
      disabled: remaining <= 0,
    };
  });

  return (
    <ModalDialog
      open={open}
      titleId="customization-title"
      title="Kustomisasi Pesanan"
      triggerRef={triggerRef}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <p className="text-sm text-[#6B5E54] -mt-2 mb-5 break-words">{menu.name}</p>

      <div className="space-y-5">
        <OptionRadioGroup
          name="chickenPart"
          legend="1. Pilih bagian ayam"
          options={partOptions}
          value={customization.chickenPart}
          onChange={(value) => onChange?.({ ...customization, chickenPart: value })}
        />

        {ORDER_CUSTOMIZATION_GROUPS.map((group, index) => (
          <OptionRadioGroup
            key={group.key}
            name={group.key}
            legend={`${index + 2}. ${group.title}`}
            options={group.options}
            value={customization[group.key]}
            onChange={(value) => onChange?.({ ...customization, [group.key]: value })}
          />
        ))}
      </div>

      {error && <AlertBanner message={error} className="mt-5" />}

      <div className="flex gap-2 mt-6">
        <Button variant="secondary" onClick={onClose} className="flex-1">
          Batal
        </Button>
        <Button
          variant="primary"
          onClick={onConfirm}
          disabled={selectedRemaining <= 0}
          className="flex-1"
        >
          Tambahkan ke Pesanan
        </Button>
      </div>
    </ModalDialog>
  );
}
