import { Keyboard, Search } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { AppTab } from '../../types/news';
import type { DockActionMeta } from '../MobileDock';

export interface DesktopNavItem {
  readonly id: string;
  readonly label: string;
  readonly action: (meta?: DockActionMeta) => void;
}

export function DesktopHeader({
  inert,
  activeTab,
  navItems,
  shortcutsOpen,
  onBrandClick,
  onOpenSaved,
  onOpenQuickSearch,
  onToggleShortcuts,
}: {
  inert: boolean;
  activeTab: AppTab;
  navItems: readonly DesktopNavItem[];
  shortcutsOpen: boolean;
  onBrandClick: () => void;
  onOpenSaved: () => void;
  onOpenQuickSearch: () => void;
  onToggleShortcuts: () => void;
}) {
  const { t } = useI18n();
  return (
    <header className="app-header hidden md:block" inert={inert ? true : undefined}>
      <div className="app-header-inner">
        <button type="button" className="brand" onClick={onBrandClick}>
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width={32} height={32} decoding="async" /> OpenNews
        </button>
        <nav aria-label={t('navMainAria')} className="hidden items-center gap-1.5 md:flex">
          {navItems.map(item => {
            const active = activeTab === item.id || (item.id === 'profile' && activeTab === 'settings');
            return (
              <button
                key={item.id}
                type="button"
                className="desktop-nav-link"
                onClick={() => item.action()}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
                {active && <span className="desktop-nav-underline" />}
              </button>
            );
          })}
          <button
            type="button"
            className="desktop-nav-link"
            aria-label={t('navSavedAria')}
            onClick={onOpenSaved}
            aria-current={activeTab === 'saved' ? 'page' : undefined}
          >
            {t('profileSaved')}
            {activeTab === 'saved' && <span className="desktop-nav-underline" />}
          </button>
        </nav>
        <div className="hidden items-center gap-1.5 md:flex">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            aria-label={`${t('headerSearchBtn')} (/)`}
            title={`${t('headerSearchBtn')} (/)`}
            className="choice-pill inline-flex min-h-11 items-center gap-2 px-3.5 py-1 text-xs"
          >
            <Search size={14} aria-hidden="true" />
            <span>{t('headerSearchBtn')}</span>
            <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">/</kbd>
          </button>
          <button
            type="button"
            onClick={onToggleShortcuts}
            aria-label={`${t('shortcutsTitle')} (?)`}
            title={`${t('shortcutsTitle')} (?)`}
            aria-haspopup="dialog"
            aria-expanded={shortcutsOpen}
            className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <Keyboard size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
