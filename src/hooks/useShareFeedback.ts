import { useCallback, useEffect, useRef, useState } from 'react';

export function useShareFeedback(durationMs = 2000) {
  const [feedback, setFeedback] = useState<'copied' | 'shared' | ''>('');
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const showFeedback = useCallback((kind: 'copied' | 'shared') => {
    window.clearTimeout(timerRef.current);
    setFeedback(kind);
    timerRef.current = window.setTimeout(() => setFeedback(''), durationMs);
  }, [durationMs]);

  return { feedback, showFeedback };
}
