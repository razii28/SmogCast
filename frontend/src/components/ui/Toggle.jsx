export default function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-mint/40 disabled:opacity-50 ${
        checked ? 'border-mint/50 bg-mint' : 'border-pine-border bg-[#101712]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full transition-transform duration-200 ${
          checked ? 'translate-x-6 bg-[#07110B]' : 'translate-x-1 bg-pine-muted'
        }`}
      />
    </button>
  );
}
