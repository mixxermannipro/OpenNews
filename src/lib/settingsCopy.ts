import type { AppLanguage } from '../types/news';
import type { Retention } from './preferences';

export interface SettingsCopy {
  motionOptions: Record<'system' | 'reduced', string>;
  hapticsLabel: string;
  hapticsHelp: string;
  retentionOptions: Record<Retention, string>;
  autoTranslateAndroid: string;
  recommendedApplied: string;
  readerNewspaperLabel: string;
  readerNewspaperHelp: string;
  ttsSystemUnsupported: string;
  ttsSystemPlaying: string;
  ttsProviderPlaying: (name: string) => string;
  ttsTestFailed: string;
  webKeysPersistLabel: string;
  webKeysPersistHelp: string;
  webKeysSessionActive: string;
}

const COPY: Record<AppLanguage, SettingsCopy> = {
  de: {
    motionOptions: { system: 'System', reduced: 'Reduziert' },
    hapticsLabel: 'Haptisches Feedback',
    hapticsHelp: 'Dezente Rückmeldung bei Umschaltern, Speichern und Tab-Wechseln.',
    retentionOptions: {
      '2': '2 Tage',
      '4': '4 Tage',
      '7': '7 Tage',
      '14': '14 Tage (Standard)',
      '30': '1 Monat (30 Tage)',
      '90': '3 Monate (90 Tage)',
    },
    autoTranslateAndroid: 'Fremdsprachige Artikel automatisch in die App-Sprache übersetzen',
    recommendedApplied: 'Empfohlene Einstellungen übernommen.',
    readerNewspaperLabel: 'Zeitungsmodus standardmäßig aktivieren',
    readerNewspaperHelp: 'Öffnet Artikel im ruhigen Zeitungs-Layout mit Serifen und Spaltenansicht auf großen Bildschirmen.',
    ttsSystemUnsupported: 'Systemstimme wird in diesem Browser nicht unterstützt.',
    ttsSystemPlaying: 'Systemstimme spielt Beispiel ab.',
    ttsProviderPlaying: name => `${name} spielt Beispiel ab.`,
    ttsTestFailed: 'Stimm-Test fehlgeschlagen.',
    webKeysPersistLabel: 'API-Schlüssel dauerhaft im Browser speichern (weniger sicher)',
    webKeysPersistHelp: 'Standardmäßig merkt sich OpenNews Web-Schlüssel nur für diese Sitzung (sessionStorage). Dauerhaftes Speichern erlaubt es Browser-Erweiterungen oder eingeschleusten Skripten auf dieser Seite, den Schlüssel auszulesen.',
    webKeysSessionActive: 'Aktuell nur für diese Browser-Sitzung gespeichert.',
  },
  en: {
    motionOptions: { system: 'System', reduced: 'Reduced' },
    hapticsLabel: 'Haptic feedback',
    hapticsHelp: 'Subtle tactile feedback on switches, saving, and tab changes.',
    retentionOptions: {
      '2': '2 days',
      '4': '4 days',
      '7': '7 days',
      '14': '14 days (Default)',
      '30': '1 month (30 days)',
      '90': '3 months (90 days)',
    },
    autoTranslateAndroid: 'Automatically translate foreign-language articles into your app language',
    recommendedApplied: 'Recommended settings applied.',
    readerNewspaperLabel: 'Enable Newspaper Mode by default',
    readerNewspaperHelp: 'Opens articles in a calm newspaper layout with serif typography and two columns on wide screens.',
    ttsSystemUnsupported: 'System voice is not supported in this browser.',
    ttsSystemPlaying: 'System voice is playing a sample.',
    ttsProviderPlaying: name => `${name} is playing a sample.`,
    ttsTestFailed: 'Voice test failed.',
    webKeysPersistLabel: 'Persist API keys across browser restarts (less secure)',
    webKeysPersistHelp: 'By default, web API keys are kept in sessionStorage for this tab session only. Persisting them allows browser extensions or injected scripts on this origin to read them later.',
    webKeysSessionActive: 'Currently kept for this browser session only.',
  },
  fr: {
    motionOptions: { system: 'Système', reduced: 'Réduit' },
    hapticsLabel: 'Retour haptique',
    hapticsHelp: 'Retour tactile discret pour les interrupteurs, l’enregistrement et les onglets.',
    retentionOptions: {
      '2': '2 jours',
      '4': '4 jours',
      '7': '7 jours',
      '14': '14 jours (Par défaut)',
      '30': '1 mois (30 jours)',
      '90': '3 mois (90 jours)',
    },
    autoTranslateAndroid: 'Traduire automatiquement les articles en langue étrangère dans la langue de l’app',
    recommendedApplied: 'Paramètres recommandés appliqués.',
    readerNewspaperLabel: 'Activer le mode journal par défaut',
    readerNewspaperHelp: 'Ouvre les articles en mise en page journal avec police serif et colonnes sur grand écran.',
    ttsSystemUnsupported: 'La voix système n’est pas prise en charge par ce navigateur.',
    ttsSystemPlaying: 'Lecture d’un extrait avec la voix système.',
    ttsProviderPlaying: name => `Lecture d’un extrait avec ${name}.`,
    ttsTestFailed: 'Le test vocal a échoué.',
    webKeysPersistLabel: 'Conserver les clés API dans le navigateur (moins sûr)',
    webKeysPersistHelp: 'Par défaut, les clés web restent uniquement dans sessionStorage pour cette session. Un stockage durable expose les clés aux extensions ou scripts sur cette origine.',
    webKeysSessionActive: 'Actuellement conservées uniquement pour cette session.',
  },
  es: {
    motionOptions: { system: 'Sistema', reduced: 'Reducido' },
    hapticsLabel: 'Respuesta háptica',
    hapticsHelp: 'Toque sutil al cambiar interruptores, guardar y cambiar de pestaña.',
    retentionOptions: {
      '2': '2 días',
      '4': '4 días',
      '7': '7 días',
      '14': '14 días (Predeterminado)',
      '30': '1 mes (30 días)',
      '90': '3 meses (90 días)',
    },
    autoTranslateAndroid: 'Traducir automáticamente artículos en otros idiomas al idioma de la app',
    recommendedApplied: 'Ajustes recomendados aplicados.',
    readerNewspaperLabel: 'Activar modo periódico por defecto',
    readerNewspaperHelp: 'Abre los artículos en diseño periódico con tipografía serif y columnas en pantallas grandes.',
    ttsSystemUnsupported: 'La voz del sistema no es compatible con este navegador.',
    ttsSystemPlaying: 'Reproduciendo muestra con la voz del sistema.',
    ttsProviderPlaying: name => `Reproduciendo muestra con ${name}.`,
    ttsTestFailed: 'Error en la prueba de voz.',
    webKeysPersistLabel: 'Guardar claves API de forma permanente en el navegador (menos seguro)',
    webKeysPersistHelp: 'Por defecto, las claves web solo se guardan en sessionStorage para esta sesión. Guardarlas de forma permanente permite que extensiones o scripts en este sitio puedan leerlas.',
    webKeysSessionActive: 'Actualmente guardadas solo para esta sesión.',
  },
  it: {
    motionOptions: { system: 'Sistema', reduced: 'Ridotto' },
    hapticsLabel: 'Feedback aptico',
    hapticsHelp: 'Leggero ritorno tattile per interruttori, salvataggi e cambio scheda.',
    retentionOptions: {
      '2': '2 giorni',
      '4': '4 giorni',
      '7': '7 giorni',
      '14': '14 giorni (Predefinito)',
      '30': '1 mese (30 giorni)',
      '90': '3 mesi (90 giorni)',
    },
    autoTranslateAndroid: 'Traduci automaticamente gli articoli in lingua straniera nella lingua dell’app',
    recommendedApplied: 'Impostazioni consigliate applicate.',
    readerNewspaperLabel: 'Attiva modalità giornale di default',
    readerNewspaperHelp: 'Apre gli articoli in stile giornale con carattere serif e colonne sugli schermi ampi.',
    ttsSystemUnsupported: 'La voce di sistema non è supportata da questo browser.',
    ttsSystemPlaying: 'Riproduzione esempio con voce di sistema.',
    ttsProviderPlaying: name => `Riproduzione esempio con ${name}.`,
    ttsTestFailed: 'Test vocale non riuscito.',
    webKeysPersistLabel: 'Salva le chiavi API in modo permanente nel browser (meno sicuro)',
    webKeysPersistHelp: 'Per impostazione predefinita, le chiavi web restano solo in sessionStorage per questa sessione. Il salvataggio permanente le rende leggibili da estensioni o script su questa pagina.',
    webKeysSessionActive: 'Attualmente salvate solo per questa sessione.',
  },
  pt: {
    motionOptions: { system: 'Sistema', reduced: 'Reduzido' },
    hapticsLabel: 'Resposta tátil',
    hapticsHelp: 'Retorno sutil ao alternar botões, salvar e trocar de aba.',
    retentionOptions: {
      '2': '2 dias',
      '4': '4 dias',
      '7': '7 dias',
      '14': '14 dias (Padrão)',
      '30': '1 mês (30 dias)',
      '90': '3 meses (90 dias)',
    },
    autoTranslateAndroid: 'Traduzir automaticamente artigos noutras línguas para o idioma da app',
    recommendedApplied: 'Configurações recomendadas aplicadas.',
    readerNewspaperLabel: 'Ativar modo jornal por padrão',
    readerNewspaperHelp: 'Abre artigos em layout de jornal com tipografia serifada e colunas em telas grandes.',
    ttsSystemUnsupported: 'A voz do sistema não é suportada neste navegador.',
    ttsSystemPlaying: 'Reproduzindo amostra com a voz do sistema.',
    ttsProviderPlaying: name => `Reproduzindo amostra com ${name}.`,
    ttsTestFailed: 'O teste de voz falhou.',
    webKeysPersistLabel: 'Salvar chaves de API permanentemente no navegador (menos seguro)',
    webKeysPersistHelp: 'Por padrão, as chaves da web ficam apenas no sessionStorage desta sessão. O armazenamento permanente permite que extensões ou scripts nesta página leiam as chaves.',
    webKeysSessionActive: 'Atualmente mantidas apenas para esta sessão.',
  },
};

export function getSettingsCopy(lang: AppLanguage): SettingsCopy {
  return COPY[lang] ?? COPY.de;
}
