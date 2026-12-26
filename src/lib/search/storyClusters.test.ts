import assert from 'node:assert/strict';
import test from 'node:test';
import { clusterStories } from './storyClusters';
import type { NewsArticle } from '../../types/news';

test('groups similar recent reports while retaining distinct events', () => {
  const article = (id: string, title: string, publishedAt = '2026-11-14T09:00:00Z') => ({
    id, title, publishedAt, category: 'Politik', sourceId: id,
  }) as NewsArticle;
  const reports = [
    article('one', 'Bundestag beschließt Haushalt für Verkehr und Schulen'),
    article('two', 'Bundestag beschließt Haushalt für Schulen und Verkehr'),
    article('old', 'Bundestag beschließt Haushalt für Schulen und Verkehr', '2026-11-01T09:00:00Z'),
    article('other', 'Bundestag diskutiert Änderungen am Rentenpaket'),
  ];
  const groups = clusterStories(reports);
  assert.deepEqual(groups.map(group => group.reports.map(report => report.id)), [['one', 'two'], ['old'], ['other']]);
});

test('groups identical short headlines across topics within the time window', () => {
  const first = { id: 'a', title: 'Bahn streikt!', category: 'Wirtschaft', publishedAt: '2026-11-14T10:00:00Z' } as NewsArticle;
  const second = { ...first, id: 'b', title: 'BAHN STREIKT', category: 'Gesellschaft' as const };
  const different = { ...first, id: 'c', title: 'Bahn droht Streik' };
  assert.deepEqual(clusterStories([first, second, different]).map(story => story.reports.map(report => report.id)), [['a', 'b'], ['c']]);
});

test('handles large article sets with indexed lookup and merges matching reports into earliest cluster', () => {
  const base = Date.parse('2026-11-14T12:00:00Z');
  const filler = Array.from({ length: 300 }, (_, i) => ({
    id: `filler-${i}`,
    title: `Thema${i}alpha Bereich${i}beta Projekt${i}gamma Region${i}delta`,
    category: 'Politik' as const,
    sourceId: `src-${i % 10}`,
    publishedAt: new Date(base - i * 60_000).toISOString(),
  }) as NewsArticle);
  const lead = {
    id: 'lead-story',
    title: 'Europäische Zentralbank senkt Leitzins deutlich im November',
    category: 'Wirtschaft' as const,
    sourceId: 'src-a',
    publishedAt: new Date(base - 10_000).toISOString(),
  } as NewsArticle;
  const followUp = {
    id: 'followup-story',
    title: 'Leitzins im November: Europäische Zentralbank senkt deutlich',
    category: 'Wirtschaft' as const,
    sourceId: 'src-b',
    publishedAt: new Date(base - 5_000).toISOString(),
  } as NewsArticle;

  const groups = clusterStories([lead, ...filler, followUp]);
  const ecbCluster = groups.find(g => g.lead.id === 'lead-story');
  assert.ok(ecbCluster);
  assert.deepEqual(ecbCluster.reports.map(r => r.id), ['lead-story', 'followup-story']);
  assert.equal(groups.length, 301);
});

test('clusters cross-category German stories with compound nouns and thousand-dot numbers', () => {
  const t0 = '2026-11-25T10:00:00Z';
  const t1 = '2026-11-25T11:30:00Z';
  const reports = [
    { id: 'masern-zeit', title: 'US-Gesundheitsbehörde meldet mehr als 6.000 Masernfälle', category: 'Gesellschaft', sourceId: 'zeit', publishedAt: t0 },
    { id: 'masern-dlf', title: 'USA: Mehr als 6.000 Maserninfektionen in diesem Jahr', category: 'Politik', sourceId: 'dlf', publishedAt: t1 },
    { id: 'rente-ts', title: 'Streit über Rente mit 63 und Respekt-Rente', category: 'Politik', sourceId: 'tagesschau', publishedAt: t0 },
    { id: 'rente-ntv', title: 'Debatte um Rente mit 63: SPD pocht auf Respekt-Rente', category: 'Politik', sourceId: 'ntv', publishedAt: t1 },
    { id: 'dart-sp', title: 'NASA-Sonde Dart hinterließ riesigen Krater auf Asteroid Dimorphos', category: 'Wissenschaft', sourceId: 'spiegel', publishedAt: t0 },
    { id: 'dart-heise', title: 'Asteroid Dimorphos: Neue Bilder zeigen Einschlagkrater der Dart-Mission', category: 'Technologie', sourceId: 'heise', publishedAt: t1 },
    { id: 'unrelated', title: 'Deutsche Bahn startet neuen Winterfahrplan im Fernverkehr', category: 'Wirtschaft', sourceId: 'faz', publishedAt: t1 },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['masern-zeit', 'masern-dlf'],
      ['rente-ts', 'rente-ntv'],
      ['dart-sp', 'dart-heise'],
      ['unrelated'],
    ],
  );
});

test('clusters German compound-word business headlines covering the same tariff agreement', () => {
  const reports = [
    {
      id: 'dlf-metall',
      title: 'Tarifabschluss - IG Metall und Arbeitgeber erzielen Einigung: 4,3 Prozent mehr Geld',
      category: 'Wirtschaft',
      sourceId: 'deutschlandfunk',
      publishedAt: '2026-11-26T16:40:00Z',
    },
    {
      id: 'hb-metall',
      title: 'Tarifkonflikt beigelegt: Neuer Metalltarif lässt Ausnahmen von 35-Stunden-Woche zu',
      category: 'Wirtschaft',
      sourceId: 'handelsblatt',
      publishedAt: '2026-11-26T16:50:00Z',
    },
    {
      id: 'ezb-other',
      title: 'Spanier Hernandez de Cos soll Lagarde bei der EZB nachfolgen',
      category: 'Wirtschaft',
      sourceId: 'zeit',
      publishedAt: '2026-11-26T16:55:00Z',
    },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['dlf-metall', 'hb-metall'],
      ['ezb-other'],
    ],
  );
});

test('clusters cross-category German compound-noun reports on the same event within 12 hours', () => {
  const reports = [
    {
      id: 'zeit-metall',
      title: 'Metall- und Elektroindustrie: Gewerkschaft und Arbeitgeber erzielen Einigung in Metall-Tarifrunde',
      category: 'Wirtschaft',
      sourceId: 'zeit',
      publishedAt: '2026-11-26T16:45:00Z',
    },
    {
      id: 'dlf-metall-pol',
      title: 'Tarifverhandlungen - Neuer Metalltarif lässt Ausnahmen von 35-Stunden-Woche zu - Steigerungen von insgesamt 4,3 Prozent',
      category: 'Politik',
      sourceId: 'deutschlandfunk',
      publishedAt: '2026-11-26T17:10:00Z',
    },
    {
      id: 'pol-other',
      title: 'Verfassungsschutz beobachtet weitere Landesverbände nach Gerichtsbeschluss',
      category: 'Politik',
      sourceId: 'tagesschau',
      publishedAt: '2026-11-26T17:15:00Z',
    },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['zeit-metall', 'dlf-metall-pol'],
      ['pol-other'],
    ],
  );
});

test('avoids false 5-character prefix clusters like minister/minimieren and links short acronyms like KI/AI and EU/NATO', () => {
  const t0 = '2026-11-27T10:00:00Z';
  const reports = [
    { id: 'minister', title: 'Minister berät über Haushalt in Berlin', category: 'Politik', sourceId: 's1', publishedAt: t0 },
    { id: 'minimieren', title: 'Minimieren Unternehmen Risiken in Berlin?', category: 'Politik', sourceId: 's2', publishedAt: t0 },
    { id: 'ki-de', title: 'EU plant neue KI Regeln für NATO Sicherheit', category: 'Technologie', sourceId: 's3', publishedAt: t0 },
    { id: 'ai-en', title: 'NATO und EU beraten über AI Regeln für Sicherheit', category: 'Technologie', sourceId: 's4', publishedAt: t0 },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['minister'],
      ['minimieren'],
      ['ki-de', 'ai-en'],
    ],
  );
});

test('clusters accented FR/ES/PT headlines using NFD diacritic folding', () => {
  const t0 = '2026-11-12T10:00:00Z';
  const reports = [
    { id: 'es-1', title: 'Sánchez anuncia reforma energética histórica en España', category: 'Politik', sourceId: 'elpais', publishedAt: t0 },
    { id: 'es-2', title: 'Sanchez presenta nueva reforma energetica en Espana', category: 'Politik', sourceId: 'elmundo', publishedAt: t0 },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].reports.map(r => r.id), ['es-1', 'es-2']);
});

test('deduplicates same-day multi-source coverage sharing two specific topic entities', () => {
  const reports = [
    {
      id: 'ts-1',
      title: 'Bundestag berät über neues Rentenpaket der Koalition',
      category: 'Politik',
      sourceId: 'tagesschau',
      publishedAt: '2026-12-11T09:00:00Z',
    },
    {
      id: 'dlf-1',
      title: 'Heftige Kritik an Rentenpaket vor Abstimmung im Bundestag',
      category: 'Politik',
      sourceId: 'deutschlandfunk',
      publishedAt: '2026-12-11T11:30:00Z',
    },
    {
      id: 'other-1',
      title: 'Neues Teleskop entdeckt eisigen Mond im Sonnensystem',
      category: 'Wissenschaft',
      sourceId: 'heise',
      publishedAt: '2026-12-11T11:45:00Z',
    },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['ts-1', 'dlf-1'],
      ['other-1'],
    ],
  );
});

test('clusters FR, ES, IT, and PT inflected forms via Romance suffix stemming', () => {
  const t0 = '2026-12-12T10:00:00Z';
  const reports = [
    { id: 'fr-1', title: 'Grandes manifestations énergétiques à Paris', category: 'Politik', sourceId: 's1', publishedAt: t0 },
    { id: 'fr-2', title: 'Paris : nouvelle manifestation énergétique prévue', category: 'Politik', sourceId: 's2', publishedAt: t0 },
    { id: 'es-1', title: 'Avanzan las negociaciones salariales en Madrid', category: 'Wirtschaft', sourceId: 's3', publishedAt: t0 },
    { id: 'es-2', title: 'Madrid retoma la negociación salarial esta semana', category: 'Wirtschaft', sourceId: 's4', publishedAt: t0 },
    { id: 'it-1', title: 'Elezioni regionali italiane confermano affluenza record', category: 'Politik', sourceId: 's5', publishedAt: t0 },
    { id: 'it-2', title: 'Affluenza record dopo la elezione regionale italiana', category: 'Politik', sourceId: 's6', publishedAt: t0 },
    { id: 'pt-1', title: 'Novas reformas econômicas aprovadas em Lisboa', category: 'Wirtschaft', sourceId: 's7', publishedAt: t0 },
    { id: 'pt-2', title: 'Lisboa aprova reforma econômica para empresas', category: 'Wirtschaft', sourceId: 's8', publishedAt: t0 },
  ] as NewsArticle[];

  const groups = clusterStories(reports);
  assert.deepEqual(
    groups.map(group => group.reports.map(r => r.id)),
    [
      ['fr-1', 'fr-2'],
      ['es-1', 'es-2'],
      ['it-1', 'it-2'],
      ['pt-1', 'pt-2'],
    ],
  );
});
