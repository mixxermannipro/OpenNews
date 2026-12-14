import { Film, Headphones } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { MediaTabFilter } from '../../lib/search/clipsEngine';
import { SourceIcon } from '../sources/SourceIcon';

export interface MediaChannelItem {
  sourceId: string;
  sourceName: string;
  sourceShortCode: string;
  sourceColor: string;
  hasClips: boolean;
}

export function MediaChannelStrip({
  channels,
  visibleChannels,
  selectedChannel,
  showAllChannels,
  filter,
  onSelectChannel,
  onToggleShowAll,
}: {
  channels: readonly MediaChannelItem[];
  visibleChannels: readonly MediaChannelItem[];
  selectedChannel: string | null;
  showAllChannels: boolean;
  filter: MediaTabFilter;
  onSelectChannel: (channelId: string | null) => void;
  onToggleShowAll: () => void;
}) {
  const { t } = useI18n();

  return (
    <div
      role="region"
      aria-label={t('sourcesTitle')}
      className="media-stories-strip -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
    >
      <button
        type="button"
        aria-pressed={selectedChannel === null}
        onClick={() => onSelectChannel(null)}
        className="media-story-btn flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 text-center"
      >
        <span
          className={`grid h-14 w-14 place-items-center rounded-full border-2 transition-transform active:scale-95 ${
            selectedChannel === null
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]'
          }`}
        >
          {filter === 'audio' ? (
            <Headphones className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Film className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <span className="w-full truncate text-[11px] font-semibold text-[var(--ink)]">
          {t('mediaChannelsAll')}
        </span>
      </button>

      {visibleChannels.map(channel => {
        const active = selectedChannel === channel.sourceId;
        return (
          <button
            key={channel.sourceId}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectChannel(active ? null : channel.sourceId)}
            className="media-story-btn flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 text-center"
          >
            <span
              className={`grid h-14 w-14 place-items-center rounded-full p-0.5 transition-transform active:scale-95 ${
                active
                  ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--canvas)]'
                  : channel.hasClips && filter !== 'audio'
                    ? 'media-story-ring'
                    : 'ring-1 ring-[var(--line)]'
              }`}
            >
              <SourceIcon
                source={{
                  id: channel.sourceId,
                  shortCode: channel.sourceShortCode,
                  accentColor: channel.sourceColor,
                }}
                size="h-12 w-12"
                rounded="rounded-full"
              />
            </span>
            <span
              className={`w-full truncate text-[11px] ${
                active ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--muted)]'
              }`}
            >
              {channel.sourceName}
            </span>
          </button>
        );
      })}

      {channels.length > 6 && (
        <button
          type="button"
          onClick={onToggleShowAll}
          aria-expanded={showAllChannels}
          className="media-story-btn flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 text-center"
        >
          <span className="grid h-14 w-14 place-items-center rounded-full border border-dashed border-[var(--line)] bg-[var(--panel)] text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--ink)]">
            {showAllChannels ? '−' : `+${channels.length - 6}`}
          </span>
          <span className="w-full truncate text-[11px] font-medium text-[var(--muted)]">
            {showAllChannels ? t('lessLabel') : t('moreLabel')}
          </span>
        </button>
      )}
    </div>
  );
}
