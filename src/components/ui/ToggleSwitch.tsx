import { triggerHaptic } from '../../lib/platform/haptics';

export function ToggleSwitch({
  label,
  checked,
  onChange,
  helpText,
  helpId,
  testId,
  disabled = false,
  className = '',
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  helpText?: string;
  helpId?: string;
  testId?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <>
      <label className={`preference-row min-h-[48px] justify-between ${className}`}>
        <span>{label}</span>
        <input
          type="checkbox"
          role="switch"
          data-testid={testId}
          checked={checked}
          disabled={disabled}
          aria-describedby={helpText && helpId ? helpId : undefined}
          onChange={event => {
            triggerHaptic('toggle');
            onChange(event.target.checked);
          }}
        />
      </label>
      {helpText && (
        <p id={helpId} className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
          {helpText}
        </p>
      )}
    </>
  );
}
