export interface ShortcutEventLike {
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  target: EventTarget | null;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function shouldHandleGlobalShortcut(event: ShortcutEventLike): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  return !isEditableTarget(event.target);
}

export function computeNextFocusedIndex(
  currentIndex: number,
  total: number,
  direction: 'next' | 'prev',
): number {
  if (total <= 0) return -1;
  if (currentIndex < 0) return direction === 'next' ? 0 : total - 1;
  if (direction === 'next') return Math.min(total - 1, currentIndex + 1);
  return Math.max(0, currentIndex - 1);
}
