import type { AppLanguage } from '../../types/news';
import type { Retention } from '../storage/preferences';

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
    webKeysPersistHelp: 'Achtung, Klartext: Standardmäßig bleiben Web-Schlüssel nur in der Sitzung (sessionStorage). Dauerhaft gespeichert liegen sie im Klartext im Browser-Speicher (localStorage) – jede Browser-Erweiterung, jedes Skript auf dieser Seite und jeder mit Zugriff auf dieses Gerät kann sie lesen. Nur auf deinem eigenen Gerät einschalten.',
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
    webKeysPersistHelp: 'Warning, plaintext: by default web keys stay in session only (sessionStorage). If persisted, they lie in plaintext in browser storage (localStorage) – any browser extension, any script on this page, and anyone with access to this device can read them. Only enable on your own device.',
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
    webKeysPersistHelp: 'Attention, en clair : par défaut les clés web restent dans la session seulement (sessionStorage). Si elles sont stockées durablement, elles reposent en clair dans le stockage du navigateur (localStorage) – toute extension, tout script sur cette page et toute personne ayant accès à cet appareil peuvent les lire. À activer uniquement sur votre propre appareil.',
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
    webKeysPersistHelp: 'Atención, texto plano: por defecto las claves web solo quedan en la sesión (sessionStorage). Si se guardan permanentemente, quedan en texto plano en el almacenamiento del navegador (localStorage): cualquier extensión, cualquier script en esta página y cualquiera con acceso a este dispositivo puede leerlas. Actívalo solo en tu propio dispositivo.',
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
    webKeysPersistHelp: 'Attenzione, testo in chiaro: per impostazione predefinita le chiavi web restano solo nella sessione (sessionStorage). Se salvate in modo permanente, giacciono in chiaro nella memoria del browser (localStorage): qualsiasi estensione, qualsiasi script su questa pagina e chiunque abbia accesso a questo dispositivo può leggerle. Attiva solo sul tuo dispositivo.',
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
    webKeysPersistHelp: 'Aviso, texto simples: por padrão, as chaves da web ficam apenas na sessão (sessionStorage). Se guardadas permanentemente, ficam em texto simples no armazenamento do navegador (localStorage) – qualquer extensão, qualquer script nesta página e qualquer pessoa com acesso a este dispositivo pode lê-las. Ativar apenas no seu próprio dispositivo.',
    webKeysSessionActive: 'Atualmente mantidas apenas para esta sessão.',
  },
};

export function getSettingsCopy(lang: AppLanguage): SettingsCopy {
  return COPY[lang] ?? COPY.de;
}

export interface AndroidAutoCopy {
  heading: string;
  modeLabel: string;
  modeAll: string;
  modeSubscribed: string;
  autoplayLabel: string;
  radioLabel: string;
  refreshLabel: string;
  wifiPrebufferLabel: string;
  syncNow: string;
  syncDone: (episodes: number, stations: number) => string;
  hint: string;
}

const AUTO_COPY: Record<AppLanguage, AndroidAutoCopy> = {
  de: {
    heading: 'Android Auto',
    modeLabel: 'Audio-Quellen im Auto',
    modeAll: 'Alle Audio-Quellen & Updates',
    modeSubscribed: 'Nur abonnierte Podcasts',
    autoplayLabel: 'Nächste Folge automatisch abspielen',
    radioLabel: 'Live-Radio im Auto anzeigen',
    refreshLabel: 'Podcasts im Auto direkt per HTTPS laden',
    wifiPrebufferLabel: 'Top-Updates im WLAN für Android Auto vorladen',
    syncNow: 'Jetzt für Android Auto aktualisieren',
    syncDone: (ep, st) => `${ep} Episoden & ${st} Radiosender bereit.`,
    hint: 'Spielt im Auto Tagesschau 20 Uhr (auch vom Vortag), DLF, Podcasts und Live-Radio ab – direkt aus der Android-Auto-Oberfläche.',
  },
  en: {
    heading: 'Android Auto',
    modeLabel: 'Audio sources in car',
    modeAll: 'All audio sources & updates',
    modeSubscribed: 'Subscribed podcasts only',
    autoplayLabel: 'Autoplay next episode in queue',
    radioLabel: 'Show Live Radio in Android Auto',
    refreshLabel: 'Fetch podcast feeds directly in car',
    wifiPrebufferLabel: 'Preload top news updates over Wi-Fi',
    syncNow: 'Refresh Android Auto now',
    syncDone: (ep, st) => `${ep} episodes & ${st} radio stations ready.`,
    hint: 'Play news updates, podcasts, and live radio straight from your car display.',
  },
  fr: {
    heading: 'Android Auto',
    modeLabel: 'Sources audio en voiture',
    modeAll: 'Toutes les sources audio',
    modeSubscribed: 'Podcasts abonnés uniquement',
    autoplayLabel: 'Lecture automatique de la suite',
    radioLabel: 'Afficher la radio en direct',
    refreshLabel: 'Actualiser les flux en direct',
    wifiPrebufferLabel: 'Précharger les flashs en Wi-Fi',
    syncNow: 'Actualiser pour Android Auto',
    syncDone: (ep, st) => `${ep} épisodes & ${st} radios prêts.`,
    hint: 'Écoutez flashs info, podcasts et radios d’information directement sur l’écran de la voiture.',
  },
  es: {
    heading: 'Android Auto',
    modeLabel: 'Fuentes de audio en el coche',
    modeAll: 'Todas las fuentes de audio',
    modeSubscribed: 'Solo podcasts suscritos',
    autoplayLabel: 'Reproducir siguiente episodio',
    radioLabel: 'Mostrar radio en directo',
    refreshLabel: 'Actualizar feeds directamente en el coche',
    wifiPrebufferLabel: 'Precargar boletines por Wi-Fi',
    syncNow: 'Actualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episodios y ${st} emisoras listos.`,
    hint: 'Escucha boletines, podcasts y radios de noticias directamente desde la pantalla del coche.',
  },
  it: {
    heading: 'Android Auto',
    modeLabel: 'Fonti audio in auto',
    modeAll: 'Tutte le fonti audio',
    modeSubscribed: 'Solo podcast seguiti',
    autoplayLabel: 'Riproduci episodio successivo',
    radioLabel: 'Mostra radio in diretta',
    refreshLabel: 'Aggiorna i feed direttamente in auto',
    wifiPrebufferLabel: 'Precarica i notiziari in Wi-Fi',
    syncNow: 'Aggiorna per Android Auto',
    syncDone: (ep, st) => `${ep} episodi e ${st} radio pronti.`,
    hint: 'Ascolta notiziari, podcast e radio live direttamente dallo schermo dell’auto.',
  },
  pt: {
    heading: 'Android Auto',
    modeLabel: 'Fontes de áudio no carro',
    modeAll: 'Todas as fontes de áudio',
    modeSubscribed: 'Apenas podcasts subscritos',
    autoplayLabel: 'Reproduzir episódio seguinte',
    radioLabel: 'Mostrar rádio ao vivo',
    refreshLabel: 'Atualizar feeds diretamente no carro',
    wifiPrebufferLabel: 'Pré-carregar boletins por Wi-Fi',
    syncNow: 'Atualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episódios e ${st} rádios prontos.`,
    hint: 'Ouça boletins, podcasts e rádios de notícias diretamente no ecrã do carro.',
  },
};

export function getAndroidAutoCopy(lang: AppLanguage): AndroidAutoCopy {
  return AUTO_COPY[lang] ?? AUTO_COPY.de;
}
