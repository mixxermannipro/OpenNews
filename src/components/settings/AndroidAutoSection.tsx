import { useState } from 'react';
import type { AndroidAutoMode, AndroidAutoSettings, AndroidAutoStatus } from '../../lib/audio/androidAuto';
import { useI18n } from '../../lib/i18n/i18n';
import { getAndroidAutoCopy } from '../../lib/i18n/settingsCopy';

export function AndroidAutoSection({
  settings,
  onChange,
  onRefresh,
}: {
  settings: AndroidAutoSettings;
  onChange: (next: AndroidAutoSettings) => void;
  onRefresh?: () => Promise<AndroidAutoStatus | null>;
}) {
  const { lang } = useI18n();
  const autoCopy = getAndroidAutoCopy(lang);
  const [autoSyncStatus, setAutoSyncStatus] = useState('');

  return (
    <div className="settings-group" aria-label={autoCopy.heading} data-testid="android-auto-settings">
      <div className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
        {autoCopy.heading}
      </div>
      <label className="preference-row preference-select">
        <span>{autoCopy.modeLabel}</span>
        <select
          className="preference-input"
          value={settings.mode}
          onChange={e => onChange({ ...settings, mode: e.target.value as AndroidAutoMode })}
        >
          <option value="all_audio">{autoCopy.modeAll}</option>
          <option value="subscribed_only">{autoCopy.modeSubscribed}</option>
        </select>
      </label>
      <label className="preference-row justify-between">
        <span>{autoCopy.autoplayLabel}</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.autoplayQueue}
          onChange={event => onChange({ ...settings, autoplayQueue: event.target.checked })}
        />
      </label>
      <label className="preference-row justify-between">
        <span>{autoCopy.radioLabel}</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.showLiveRadio}
          onChange={event => onChange({ ...settings, showLiveRadio: event.target.checked })}
        />
      </label>
      <label className="preference-row justify-between">
        <span>{autoCopy.refreshLabel}</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.directFeedRefresh}
          onChange={event => onChange({ ...settings, directFeedRefresh: event.target.checked })}
        />
      </label>
      <label className="preference-row justify-between">
        <span>{autoCopy.wifiPrebufferLabel}</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.wifiPrebuffer ?? true}
          onChange={event => onChange({ ...settings, wifiPrebuffer: event.target.checked })}
        />
      </label>
      <p className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">{autoCopy.hint}</p>
      {onRefresh && (
        <div className="px-4 pb-3 space-y-1.5">
          <button
            type="button"
            className="choice-pill min-h-[44px]"
            onClick={() => {
              setAutoSyncStatus('');
              void onRefresh().then(status => {
                if (status) {
                  setAutoSyncStatus(autoCopy.syncDone(status.cachedEpisodes, status.radioStations));
                }
              });
            }}
          >
            {autoCopy.syncNow}
          </button>
          {autoSyncStatus && (
            <p role="status" className="text-xs font-medium text-[var(--accent)]">
              {autoSyncStatus}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
