import { Check, Plus } from 'lucide-react';
import type { StarterPack } from '../../lib/feeds/catalog';

export function StarterPackCard({
  pack,
  allSelected,
  countText,
  actionLabel,
  onToggle,
}: {
  pack: StarterPack;
  allSelected: boolean;
  countText: string;
  actionLabel: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={allSelected}
      className={`tactile-press settings-group flex flex-col items-start gap-1.5 p-3.5 text-left transition ${
        allSelected ? 'border-[var(--accent)] bg-[var(--accent-soft,var(--control))]' : 'hover:bg-[var(--control)]'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-sm font-bold text-[var(--ink)]">{pack.label}</span>
        {allSelected ? (
          <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
        ) : (
          <Plus size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
        )}
      </div>
      <p className="text-xs leading-relaxed text-[var(--muted)]">{pack.subtitle}</p>
      <span className="mt-auto text-[11px] font-semibold text-[var(--accent)]">
        {countText} · {actionLabel}
      </span>
    </button>
  );
}
