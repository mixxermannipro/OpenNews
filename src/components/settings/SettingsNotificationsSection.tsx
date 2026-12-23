import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell } from 'lucide-react';
import type { NewsCategory, NotificationSettings } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { NewsPush } from '../../lib/platform/newsPush';
import { TopicChoices } from './TopicChoices';

interface SettingsNotificationsSectionProps {
  notifications: NotificationSettings;
  pushStatus: string;
  pushPermissionDenied: boolean;
  requestingPushPermission: boolean;
  onUpdateNotifications: (next: NotificationSettings) => void;
  onSendTestNotification: () => void;
}

/** Android clamps intervals below 45 to 30 (NewsPushMonitorService), so
 *  only offer [30, 60] there; web keeps the full [15, 30, 60] choice. */
export function notificationIntervalOptions(platform: string): readonly (15 | 30 | 60)[] {
  return platform === 'android' ? [30, 60] : [15, 30, 60];
}

export const SettingsNotificationsSection: React.FC<SettingsNotificationsSectionProps> = ({
  notifications,
  pushStatus,
  pushPermissionDenied,
  requestingPushPermission,
  onUpdateNotifications,
  onSendTestNotification,
}) => {
  const { t } = useI18n();
  const [androidSettingsUnavailable, setAndroidSettingsUnavailable] = useState(false);

  return (
    <div className="liquid-glass rounded-[26px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Bell className="h-5 w-5 text-emerald-500" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">{t('notifTitle')}</h2>
            <p className="text-xs text-[var(--muted)]">
              {Capacitor.getPlatform() === 'android'
                ? t('notifAndroidDesc')
                : t('notifBrowserDesc')}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={notifications.enabled}
          aria-label={t('notifToggleAria')}
          disabled={requestingPushPermission}
          onClick={() => onUpdateNotifications({ ...notifications, enabled: !notifications.enabled })}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
            notifications.enabled ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              notifications.enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {(pushStatus || (pushPermissionDenied && androidSettingsUnavailable)) && (
        <p role="status" className="text-sm">
          {pushPermissionDenied && androidSettingsUnavailable
            ? t('notifAndroidInfoHint')
            : pushStatus}
        </p>
      )}
      {pushPermissionDenied && Capacitor.getPlatform() === 'android' && (
        <button
          type="button"
          className="choice-pill"
          onClick={() => {
            setAndroidSettingsUnavailable(false);
            void NewsPush.openSettings().catch(() => setAndroidSettingsUnavailable(true));
          }}
        >
          {t('briefingOpenAndroidSettings')}
        </button>
      )}
      {notifications.enabled && (
        <div className="space-y-4 border-t border-[var(--line)] pt-3">
          <label className="preference-row px-0">
            {t('notifBreakingOnly')}
            <input
              type="checkbox"
              data-testid="notif-breaking-only-toggle"
              checked={notifications.breakingOnly}
              onChange={event => onUpdateNotifications({ ...notifications, breakingOnly: event.target.checked })}
            />
          </label>
          <div className="space-y-2" data-testid="notif-topics-section">
            <p className="text-sm font-semibold">{t('notifTopicsTitle')}</p>
            <p className="text-sm text-[var(--muted)]">
              {notifications.breakingOnly ? t('notifTopicsForAlertsDesc') : t('notifTopicsEmptyHint')}
            </p>
            <TopicChoices
              topics={notifications.topics as NewsCategory[]}
              onChange={topics => onUpdateNotifications({ ...notifications, topics })}
            />
          </div>
          <fieldset className="flex flex-wrap items-center gap-3">
            <legend className="mb-2 text-sm font-semibold">{t('notifWindowLegend')}</legend>
            <label className="flex items-center gap-2">
              {t('notifFrom')}{' '}
              <input
                type="time"
                className="preference-input"
                value={notifications.from ?? '00:00'}
                onChange={event => onUpdateNotifications({ ...notifications, from: event.target.value || undefined })}
              />
            </label>
            <label className="flex items-center gap-2">
              {t('notifUntil')}{' '}
              <input
                type="time"
                className="preference-input"
                value={notifications.until ?? '23:59'}
                onChange={event => onUpdateNotifications({ ...notifications, until: event.target.value || undefined })}
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateNotifications({ ...notifications, from: '00:00', until: '23:59' })}
                className={`choice-pill text-xs ${(notifications.from ?? '00:00') === '00:00' && (notifications.until ?? '23:59') === '23:59' ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]' : ''}`}
              >
                {t('notifAllDay')}
              </button>
              <button
                type="button"
                onClick={() => onUpdateNotifications({ ...notifications, from: '07:00', until: '22:00' })}
                className={`choice-pill text-xs ${notifications.from === '07:00' && notifications.until === '22:00' ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]' : ''}`}
              >
                {t('notifDaytime')}
              </button>
            </div>
          </fieldset>
          <div className="space-y-2">
            <p className="text-sm font-semibold">{t('notifIntervalTitle')}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('notifIntervalGroupAria')}>
              {notificationIntervalOptions(Capacitor.getPlatform()).map(mins => (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={(notifications.intervalMinutes ?? 30) === mins}
                  onClick={() => onUpdateNotifications({ ...notifications, intervalMinutes: mins })}
                  className={`choice-pill text-xs ${(notifications.intervalMinutes ?? 30) === mins ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]' : ''}`}
                >
                  {t('notifIntervalOption', { mins })}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onSendTestNotification} className="choice-pill">{t('notifSendTest')}</button>
            {Capacitor.getPlatform() === 'android' && (
              <button
                type="button"
                onClick={() => { void NewsPush.openSettings().catch(() => setAndroidSettingsUnavailable(true)); }}
                className="choice-pill"
              >
                {t('notifChannelsSound')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
