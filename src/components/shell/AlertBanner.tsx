import { Bell } from 'lucide-react';

export function AlertBanner({ alertBanner }: { alertBanner: { title: string; source: string } | null }) {
  if (!alertBanner) return null;
  return (
    <div
      key={alertBanner.title}
      role="status"
      className="motion-banner-in liquid-glass-dock fixed left-1/2 z-[60] flex w-[92%] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl p-3.5 shadow-xl"
      style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]">
        <Bell className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-[var(--accent)]">{alertBanner.source}</p>
        <p className="truncate text-xs font-semibold text-[var(--ink)]">
          {alertBanner.title}
        </p>
      </div>
    </div>
  );
}
