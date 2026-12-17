import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface ChangelogHighlight {
  label?: string;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  highlights: ChangelogHighlight[];
}

export interface LanguageInfo {
  code: string;
  autonym: string;
  nameDe: string;
  nameEn: string;
}

export interface StarterPackInfo {
  id: string;
  label: string;
  subtitle: string;
  language: string;
}

export interface ProductData {
  version: string;
  versionCode: number;
  license: string;
  sourcesCount: number;
  languageCount: number;
  languages: LanguageInfo[];
  starterPacksCount: number;
  starterPacks: StarterPackInfo[];
  radioCount: number;
  featuredRadioStations: string[];
  offlinePackMax: number | null;
  latestReleaseDate: string;
  changelogEntries: ChangelogEntry[];
}

const LANGUAGE_LABELS: Record<string, Omit<LanguageInfo, 'code'>> = {
  de: { autonym: 'Deutsch', nameDe: 'Deutsch', nameEn: 'German' },
  en: { autonym: 'English', nameDe: 'Englisch', nameEn: 'English' },
  fr: { autonym: 'Français', nameDe: 'Französisch', nameEn: 'French' },
  es: { autonym: 'Español', nameDe: 'Spanisch', nameEn: 'Spanish' },
  it: { autonym: 'Italiano', nameDe: 'Italienisch', nameEn: 'Italian' },
  pt: { autonym: 'Português', nameDe: 'Portugiesisch', nameEn: 'Portuguese' },
};

const PREFERRED_RADIO_NAMES = [
  'Deutschlandfunk',
  'BR24',
  'SWR3',
  'BBC World Service',
  'NDR Info',
  'WDR 5',
];

const cache = new Map<string, ProductData>();

export function resolveRepoRoot(override?: string): string {
  if (override) return resolve(override);
  if (process.env.OPENNEWS_REPO_ROOT) return resolve(process.env.OPENNEWS_REPO_ROOT);
  const currentDir = dirname(fileURLToPath(import.meta.url));
  return resolve(currentDir, '../../../..');
}

function parseVersionProperties(raw: string): { version: string; versionCode: number } {
  const map = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    map.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
  }
  const version = map.get('versionName') ?? '';
  const codeRaw = map.get('versionCode') ?? '';
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`Ungültiger oder fehlender versionName in version.properties: "${version}"`);
  }
  if (!/^[1-9]\d*$/.test(codeRaw)) {
    throw new Error(`Ungültiger oder fehlender versionCode in version.properties: "${codeRaw}"`);
  }
  return { version, versionCode: Number.parseInt(codeRaw, 10) };
}

function stripMarkdown(input: string): string {
  return input
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBullet(rawBullet: string): ChangelogHighlight {
  const leadBold = rawBullet.match(/^\*\*([^*]+?):\*\*\s*(.*)$/);
  if (leadBold) {
    const label = stripMarkdown(leadBold[1]).replace(/\s*\(#\d+\)\s*$/, '').trim();
    const rest = stripMarkdown(leadBold[2]);
    if (rest) return { label, text: rest };
    return { text: label };
  }
  const onlyBold = rawBullet.match(/^\*\*([^*]+?)\*\*\.?\s*$/);
  if (onlyBold) {
    return { text: stripMarkdown(onlyBold[1]) };
  }
  return { text: stripMarkdown(rawBullet) };
}

function buildReleaseTitle(version: string, highlights: ChangelogHighlight[]): string {
  const first = highlights[0];
  if (!first) return `Version ${version}`;
  if (first.label && first.label.length <= 64) {
    return first.label;
  }
  const sentence = first.text.split(/[.;:]/)[0]?.trim() ?? '';
  if (sentence.length >= 6 && sentence.length <= 64) {
    return sentence;
  }
  return `Version ${version}`;
}

function buildReleaseSummary(highlights: ChangelogHighlight[]): string {
  if (highlights.length === 0) return 'Wartungs- und Qualitätsupdate für OpenNews.';
  const parts: string[] = [];
  for (const item of highlights.slice(0, 2)) {
    const sentence = item.label ? `${item.label}: ${item.text}` : item.text;
    const normalized = sentence.endsWith('.') ? sentence : `${sentence}.`;
    parts.push(normalized);
    if (parts.join(' ').length >= 160) break;
  }
  return parts.join(' ');
}

export function parseChangelogMarkdown(raw: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  const lines = raw.split(/\r?\n/);
  let current: { version: string; date: string; bullets: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const highlights = current.bullets.map(parseBullet).filter(item => item.text.length > 0);
    entries.push({
      version: current.version,
      date: current.date,
      title: buildReleaseTitle(current.version, highlights),
      summary: buildReleaseSummary(highlights),
      highlights,
    });
    current = null;
  };

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+\[([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?/);
    if (headingMatch) {
      flush();
      const version = headingMatch[1].trim();
      const date = headingMatch[2]?.trim();
      if (version.toLowerCase() !== 'unreleased' && date) {
        current = { version, date, bullets: [] };
      }
      continue;
    }
    if (!current) continue;
    const bulletMatch = line.match(/^\s*-\s+(.+)$/);
    if (bulletMatch) {
      current.bullets.push(bulletMatch[1].trim());
    }
  }
  flush();
  return entries;
}

function resolveLanguageInfo(code: string): LanguageInfo {
  const known = LANGUAGE_LABELS[code];
  if (known) return { code, ...known };
  const deDisplay = new Intl.DisplayNames(['de'], { type: 'language' }).of(code) ?? code;
  const enDisplay = new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  return { code, autonym: deDisplay, nameDe: deDisplay, nameEn: enDisplay };
}

function readOfflinePackMax(repoRoot: string): number | null {
  const path = join(repoRoot, 'src/lib/reader/offlinePack.ts');
  if (!existsSync(path)) return null;
  const content = readFileSync(path, 'utf8');
  const match = content.match(/options\.maxCount\s*\?\?\s*(\d+)/);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function readCatalogSnapshot(repoRoot: string) {
  const req = createRequire(import.meta.url);
  const tsxEntry = req.resolve('tsx');
  const tsxLoaderUrl = pathToFileURL(tsxEntry).href;
  const catalogPath = join(repoRoot, 'src/lib/feeds/catalog.ts');
  const radioPath = join(repoRoot, 'src/lib/audio/radioCatalog.ts');

  const script = `
    import { DEFAULT_SOURCES, STARTER_PACKS } from ${JSON.stringify(pathToFileURL(catalogPath).href)};
    import { RADIO_STATIONS } from ${JSON.stringify(pathToFileURL(radioPath).href)};
    const seenLangs = [];
    for (const src of DEFAULT_SOURCES) {
      if (src.language && !seenLangs.includes(src.language)) {
        seenLangs.push(src.language);
      }
    }
    console.log(JSON.stringify({
      sourcesCount: DEFAULT_SOURCES.length,
      languageCodes: seenLangs,
      starterPacks: STARTER_PACKS.map((p) => ({
        id: String(p.id),
        label: String(p.label),
        subtitle: String(p.subtitle),
        language: String(p.language),
      })),
      radioCount: RADIO_STATIONS.length,
      radioNames: RADIO_STATIONS.map((r) => String(r.name)),
    }));
  `;

  const output = execFileSync(
    process.execPath,
    ['--import', tsxLoaderUrl, '--input-type=module', '-e', script],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  return JSON.parse(output.trim()) as {
    sourcesCount: number;
    languageCodes: string[];
    starterPacks: StarterPackInfo[];
    radioCount: number;
    radioNames: string[];
  };
}

export function loadProductData(repoRootOverride?: string): ProductData {
  const repoRoot = resolveRepoRoot(repoRootOverride);
  const cached = cache.get(repoRoot);
  if (cached) return cached;

  const { version, versionCode } = parseVersionProperties(
    readFileSync(join(repoRoot, 'version.properties'), 'utf8'),
  );
  const rootPkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as { license?: string };
  const license = (rootPkg.license ?? 'AGPL-3.0-or-later').trim();
  const changelogEntries = parseChangelogMarkdown(
    readFileSync(join(repoRoot, 'CHANGELOG.md'), 'utf8'),
  );
  const catalog = readCatalogSnapshot(repoRoot);
  const languages = catalog.languageCodes.map(resolveLanguageInfo);
  const preferred = PREFERRED_RADIO_NAMES.filter(name => catalog.radioNames.includes(name));
  const featuredRadioStations = preferred.length > 0 ? preferred : catalog.radioNames.slice(0, 4);

  const data: ProductData = {
    version,
    versionCode,
    license,
    sourcesCount: catalog.sourcesCount,
    languageCount: languages.length,
    languages,
    starterPacksCount: catalog.starterPacks.length,
    starterPacks: catalog.starterPacks,
    radioCount: catalog.radioCount,
    featuredRadioStations,
    offlinePackMax: readOfflinePackMax(repoRoot),
    latestReleaseDate: changelogEntries[0]?.date ?? '2026-12-15',
    changelogEntries,
  };

  cache.set(repoRoot, data);
  return data;
}

export const productData = loadProductData();
