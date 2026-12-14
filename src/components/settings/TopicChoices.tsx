import React from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import { TOPICS } from '../../lib/storage/preferences';
import type { NewsCategory } from '../../types/news';

export const TopicChoices = React.memo(function TopicChoices({
  topics,
  onChange,
}: {
  topics: NewsCategory[];
  onChange: (topics: NewsCategory[]) => void;
}) {
  const { t, categoryLabel } = useI18n();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('profileTopics')}>
      {TOPICS.map(topic => (
        <button
          key={topic}
          type="button"
          className="choice-pill"
          aria-pressed={topics.includes(topic)}
          onClick={() => onChange(topics.includes(topic) ? topics.filter(item => item !== topic) : [...topics, topic])}
        >
          {categoryLabel(topic)}
        </button>
      ))}
    </div>
  );
});
