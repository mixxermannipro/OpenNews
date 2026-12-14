import { Search, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';

export function SearchInput({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  clearLabel,
  className = '',
  testId,
  inputRef,
  autoFocus = false,
  onKeyDown,
  onClear,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  clearLabel: string;
  className?: string;
  testId?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  autoFocus?: boolean;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onClear?: () => void;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search size={15} className="pointer-events-none absolute left-3 text-[var(--muted)]" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        type="search"
        value={value}
        autoFocus={autoFocus}
        data-testid={testId}
        onChange={event => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="preference-input w-full pl-9 pr-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          aria-label={clearLabel}
          className="absolute right-1.5 grid h-8 w-8 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
