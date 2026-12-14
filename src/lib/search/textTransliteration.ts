import type { AppLanguage, NewsSource } from '../../types/news';

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', є: 'ye', і: 'i', ї: 'yi', ґ: 'g',
};

const GREEK: Record<string, string> = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x',
  ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
};

const ARABIC: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'i', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r',
  ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l',
  م: 'm', ن: 'n', ه: 'h', ة: 'a', و: 'w', ي: 'y', ى: 'a', ؤ: 'w', ئ: 'y', ء: '',
};

const SPECIAL_LATIN: Record<string, string> = { ß: 'ss', ı: 'i', İ: 'i', ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', þ: 'th' };

export const LANGUAGE_ALIASES: Record<AppLanguage, string[]> = {
  de: ['de', 'deutsch', 'german', 'allemand', 'aleman', 'tedesco', 'alemao', 'dach', 'almanca', 'alman', 'немецкий', 'المانية'],
  en: ['en', 'english', 'englisch', 'anglais', 'ingles', 'inglese', 'international', 'global', 'ingilizce', 'английский', 'انجليزية'],
  fr: ['fr', 'francais', 'franzosisch', 'french', 'frances', 'francese', 'frankreich', 'france', 'fransizca', 'французский', 'فرنسية'],
  es: ['es', 'espanol', 'spanisch', 'spanish', 'espagnol', 'spagnolo', 'espanhol', 'spanien', 'spain', 'ispanyolca', 'испанский'],
  it: ['it', 'italiano', 'italienisch', 'italian', 'italien', 'italy', 'italia', 'italyanca', 'итальянский'],
  pt: ['pt', 'portugues', 'portugiesisch', 'portuguese', 'portugais', 'portoghese', 'brasil', 'brazil', 'portugal', 'portekizce', 'португальский'],
};

export const REGION_ALIASES: Record<string, string[]> = {
  DE: ['de', 'deutschland', 'germany', 'allemagne', 'alemania', 'germania', 'dach', 'münchen', 'muenchen', 'bayern', 'berlin'],
  AT: ['at', 'österreich', 'oesterreich', 'osterreich', 'austria', 'autriche', 'dach', 'wien'],
  CH: ['ch', 'schweiz', 'switzerland', 'suisse', 'svizzera', 'suiza', 'dach', 'zürich', 'zuerich'],
  UK: ['uk', 'gb', 'grobbritannien', 'grossbritannien', 'britain', 'england', 'london', 'vereinigte konigreich'],
  US: ['us', 'usa', 'amerika', 'america', 'united states', 'vereinigte staaten'],
  FR: ['fr', 'frankreich', 'france', 'francia', 'paris'],
  ES: ['es', 'spanien', 'spain', 'espana', 'espagne', 'spagna', 'madrid'],
  IT: ['it', 'italien', 'italy', 'italia', 'italie', 'rom', 'roma'],
  PT: ['pt', 'portugal', 'lisboa', 'lissabon'],
  BR: ['br', 'brasilien', 'brazil', 'brasil', 'bresil', 'brasile'],
  EU: ['eu', 'europa', 'europe', 'brussel', 'brussels'],
  INT: ['int', 'international', 'welt', 'world', 'global', 'monde', 'mundo'],
};

export const CATEGORY_SEARCH_SYNONYMS: Record<NewsSource['category'], string> = {
  Politik: 'politik politics politique politica',
  Wirtschaft: 'wirtschaft business economy economie economia finanza finanzas financas',
  Technologie: 'technologie technology tech technologie tecnologia',
  Wissenschaft: 'wissenschaft science sciences ciencia scienza ciencias',
  Europa: 'europa europe eu',
  Gesellschaft: 'gesellschaft society societe sociedad societa sociedade',
  Kultur: 'kultur culture cultura',
  Sport: 'sport sports deportes sport desporto esportes',
};

export const TYPE_SEARCH_ALIASES: Record<'radio' | 'news' | 'podcast' | 'video' | 'custom', readonly string[]> = {
  radio: ['radio', 'radyo', 'sender', 'live', 'stream', 'радио', 'راديو'],
  news: ['news', 'nachrichten', 'haber', 'haberler', 'actualites', 'noticias', 'notizie', 'новости', 'اخبار'],
  podcast: ['podcast', 'podcasts', 'audio', 'подкаст'],
  video: ['video', 'videos', 'clips', 'youtube', 'видео'],
  custom: ['custom', 'eigene'],
};

/** True when the text contains letters outside the Latin script. */
export function hasNonLatinLetters(value: string): boolean {
  return /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}]/u.test(value);
}

/**
 * Folds text into lowercase ASCII-ish Latin: strips accents, folds umlauts/Turkish letters and
 * transliterates Cyrillic, Greek and Arabic (both directions then compare in Latin).
 */
export function foldToLatin(value: string): string {
  let pass1 = '';
  for (const raw of value.normalize('NFC')) {
    if (SPECIAL_LATIN[raw]) {
      pass1 += SPECIAL_LATIN[raw];
      continue;
    }
    const ch = raw.toLowerCase();
    pass1 += CYRILLIC[ch] ?? SPECIAL_LATIN[ch] ?? ch;
  }
  const pass2 = pass1
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '')
    .replace(/μπ/g, 'b')
    .replace(/ντ/g, 'd')
    .replace(/γκ|γγ/g, 'g')
    .replace(/ου/g, 'ou');
  let out = '';
  for (const ch of pass2) {
    out += GREEK[ch] ?? ARABIC[ch] ?? ch;
  }
  return out;
}

/** Splits into `\p{L}\p{N}` tokens after folding. Keeps dots inside tokens (e.g. "heise.de"). */
export function tokenizeForSearch(value: string): string[] {
  return foldToLatin(value)
    .split(/[^\p{L}\p{N}.]+/u)
    .map((token) => token.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

/** Vowel-less consonant skeleton; makes "aljazeera" and transliterated "الجزيرة" comparable. */
export function consonantSkeleton(token: string): string {
  return token
    .replace(/dh|th|kh|gh|sh|ch/g, (digraph) => digraph[0])
    .replace(/[aeiouyhw]/g, '')
    .replace(/[qc]/g, 'k')
    .replace(/(.)\1+/g, '$1');
}

/** Optimal-string-alignment (Damerau-Levenshtein) distance with an early cutoff. */
export function damerauLevenshtein(a: string, b: string, maxDistance = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i += 1) {
    rows.push(new Array<number>(b.length + 1).fill(0));
    rows[i][0] = i;
  }
  for (let j = 0; j <= b.length; j += 1) rows[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, rows[i - 2][j - 2] + 1);
      }
      rows[i][j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > maxDistance) return maxDistance + 1;
  }
  return rows[a.length][b.length];
}

/** Allowed typo budget by token length (short tokens get none to avoid noise). */
export function typoBudget(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}
