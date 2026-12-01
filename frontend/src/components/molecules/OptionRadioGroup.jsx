export default function OptionRadioGroup({
  name,
  legend,
  options = [],
  value,
  onChange,
  className = '',
}) {
  return (
    <fieldset className={`min-w-0 ${className}`.trim()}>
      <legend className="text-sm font-bold text-[#1F1915] mb-2">{legend}</legend>
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          const disabled = Boolean(option.disabled);
          return (
            <label
              key={option.value}
              className={`min-h-[44px] p-3 rounded-xl border text-sm transition-colors motion-reduce:transition-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#C84B24] has-[:focus-visible]:ring-offset-1 ${
                disabled
                  ? 'border-[#E7DFD3] bg-[#FAF7F2] text-[#6B5E54] opacity-60 cursor-not-allowed'
                  : selected
                    ? 'border-[#C84B24] bg-[#FFF3E8] text-[#A93B19] font-semibold cursor-pointer'
                    : 'border-[#E7DFD3] bg-white text-[#6B5E54] hover:border-[#C84B24] cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                disabled={disabled}
                onChange={() => onChange?.(option.value)}
                className="accent-[#C84B24] mr-2"
              />
              <span>{option.label}</span>
              {option.hint && <span className="block text-[11px] mt-1 ml-5">{option.hint}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
