import React, { useState } from 'react';
import { BellOff, Radar, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { MuteDuration, MutedKeywordRule } from '../../lib/search/keywordFilter';

export function KeywordFilterDrawer({
  trackedKeywords,
  mutedKeywords,
  onAddTrackedKeyword,
  onRemoveTrackedKeyword,
  onAddMuteKeyword,
  onRemoveMuteKeyword,
}: {
  trackedKeywords: string[];
  mutedKeywords: MutedKeywordRule[];
  onAddTrackedKeyword: (keyword: string) => void;
  onRemoveTrackedKeyword: (keyword: string) => void;
  onAddMuteKeyword: (keyword: string, duration: MuteDuration) => void;
  onRemoveMuteKeyword: (id: string) => void;
}) {
  const { t } = useI18n();
  const [radarInput, setRadarInput] = useState('');
  const [muteInput, setMuteInput] = useState('');
  const [muteDuration, setMuteDuration] = useState<MuteDuration>('7d');

  const submitRadar = (event: React.FormEvent) => {
    event.preventDefault();
    if (radarInput.trim().length < 2) return;
    onAddTrackedKeyword(radarInput.trim());
    setRadarInput('');
  };

  const submitMute = (event: React.FormEvent) => {
    event.preventDefault();
    if (muteInput.trim().length < 2) return;
    onAddMuteKeyword(muteInput.trim(), muteDuration);
    setMuteInput('');
  };

  return (
    <div className="settings-group overflow-hidden">
      <div className="grid gap-5 p-4 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            <Radar size={13} aria-hidden="true" />
            <span>{t('discoverRadarTitle')}</span>
          </div>
          <form onSubmit={submitRadar} className="flex gap-2">
            <input
              type="text"
              value={radarInput}
              onChange={e => setRadarInput(e.target.value)}
              placeholder={t('discoverRadarPlaceholder')}
              className="preference-input min-w-0 flex-1 text-sm"
            />
            <button type="submit" className="choice-pill shrink-0">
              {t('discoverRadarAdd')}
            </button>
          </form>
          {trackedKeywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {trackedKeywords.map(keyword => (
                <span
                  key={keyword}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-2)] pl-3 pr-1.5 py-1 text-xs font-semibold text-[var(--ink)]"
                >
                  {keyword}
                  <button
                    type="button"
                    onClick={() => onRemoveTrackedKeyword(keyword)}
                    aria-label={`${keyword} ${t('sourcesDelete')}`}
                    className="grid h-6 w-6 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            <BellOff size={13} aria-hidden="true" />
            <span>{t('discoverMuteTitle')}</span>
          </div>
          <form onSubmit={submitMute} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={muteInput}
                onChange={e => setMuteInput(e.target.value)}
                placeholder={t('discoverMutePlaceholder')}
                className="preference-input min-w-0 flex-1 text-sm"
              />
              <button type="submit" className="choice-pill shrink-0">
                {t('discoverMuteAdd')}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['24h', t('discoverMute24h')],
                ['7d', t('discoverMute7d')],
                ['forever', t('discoverMuteForever')],
              ] as const).map(([dur, label]) => (
                <button
                  key={dur}
                  type="button"
                  aria-pressed={muteDuration === dur}
                  onClick={() => setMuteDuration(dur)}
                  className="choice-pill min-h-9 px-3 text-xs"
                >
                  {label}
                </button>
              ))}
            </div>
          </form>
          {mutedKeywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {mutedKeywords.map(rule => (
                <span
                  key={rule.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-2)] pl-3 pr-1.5 py-1 text-xs font-medium text-[var(--muted)]"
                >
                  <span className="line-through text-[var(--ink)]">{rule.keyword}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveMuteKeyword(rule.id)}
                    aria-label={`${rule.keyword} ${t('sourcesDelete')}`}
                    className="grid h-6 w-6 place-items-center rounded-full hover:bg-[var(--control)] hover:text-[var(--ink)]"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
