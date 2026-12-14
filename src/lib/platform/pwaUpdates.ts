import type { AppLanguage } from '../../types/news';

type Listener = () => void;

let updateAvailable = false;
let pendingApply: (() => Promise<void> | void) | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function notifyUpdateAvailable(applyFn: () => Promise<void> | void): void {
  pendingApply = applyFn;
  if (!updateAvailable) {
    updateAvailable = true;
    emit();
  }
}

export function dismissPwaUpdate(): void {
  if (!updateAvailable) return;
  updateAvailable = false;
  emit();
}

export async function applyPwaUpdate(): Promise<void> {
  updateAvailable = false;
  emit();
  if (pendingApply) {
    await pendingApply();
  }
}

export function subscribePwaUpdate(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaUpdateAvailable(): boolean {
  return updateAvailable;
}

const UPDATE_COPY: Record<AppLanguage, { message: string; reload: string; dismiss: string }> = {
  de: { message: 'Neue Version verfügbar', reload: 'Neu laden', dismiss: 'Später' },
  en: { message: 'New version available', reload: 'Reload', dismiss: 'Later' },
  fr: { message: 'Nouvelle version disponible', reload: 'Recharger', dismiss: 'Plus tard' },
  es: { message: 'Nueva versión disponible', reload: 'Recargar', dismiss: 'Más tarde' },
  it: { message: 'Nuova versione disponibile', reload: 'Ricarica', dismiss: 'Dopo' },
  pt: { message: 'Nova versão disponível', reload: 'Recarregar', dismiss: 'Depois' },
};

export function getPwaUpdateCopy(lang: AppLanguage) {
  return UPDATE_COPY[lang] ?? UPDATE_COPY.de;
}
