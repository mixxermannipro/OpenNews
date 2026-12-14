import { USER_REGIONS, getRegionFlag, getRegionName, type UserRegion } from '../../lib/i18n/regionFormat';
import type { AppLanguage } from '../../types/news';

const CORE_REGIONS: readonly UserRegion[] = ['DE', 'AT', 'CH', 'UK', 'US', 'FR'];

export function OtherCountriesDisclosure({
  expanded,
  onToggleExpanded,
  activeRegion,
  lang,
  moreLabel,
  lessLabel,
  onSelectRegion,
}: {
  expanded: boolean;
  onToggleExpanded: () => void;
  activeRegion: UserRegion;
  lang: AppLanguage;
  moreLabel: string;
  lessLabel: string;
  onSelectRegion: (region: UserRegion) => void;
}) {
  const visibleRegions: readonly UserRegion[] = expanded
    ? USER_REGIONS
    : CORE_REGIONS.includes(activeRegion)
      ? CORE_REGIONS
      : [activeRegion, 'DE', 'AT', 'CH', 'UK', 'US'];

  return (
    <div className="flex flex-wrap gap-1.5" role="group">
      {visibleRegions.map(region => {
        const selected = activeRegion === region;
        return (
          <button
            key={region}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelectRegion(region)}
            className="choice-pill min-h-[44px] inline-flex items-center gap-1.5 text-xs"
          >
            <span>{getRegionFlag(region)}</span>
            <span>{getRegionName(region, lang)}</span>
          </button>
        );
      })}
      {(expanded || visibleRegions.length < USER_REGIONS.length) && (
        <button
          type="button"
          onClick={onToggleExpanded}
          className="choice-pill min-h-[44px] text-xs text-[var(--muted)]"
        >
          {expanded ? lessLabel : `${moreLabel} (+${USER_REGIONS.length - visibleRegions.length})`}
        </button>
      )}
    </div>
  );
}
