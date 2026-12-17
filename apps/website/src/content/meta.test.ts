import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alternateRoutes, routes, type Route } from './meta.ts';

const indexable = Object.entries(routes).filter(([path]) => path !== '/404');

test('every indexable route has a unique title of 50-60 and a description of 150-160 chars', () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const [path, { title, description }] of indexable) {
    assert.ok(title.length >= 50 && title.length <= 60, `${path}: title has ${title.length} chars`);
    assert.ok(
      description.length >= 150 && description.length <= 160,
      `${path}: description has ${description.length} chars`,
    );
    assert.ok(!titles.has(title), `${path}: duplicate title`);
    assert.ok(!descriptions.has(description), `${path}: duplicate description`);
    titles.add(title);
    descriptions.add(description);
  }
});

test('the prerendered page set is the ten indexable routes plus the 404 page', () => {
  assert.deepEqual(
    indexable.map(([path]) => path).sort(),
    [
      '/',
      '/changelog/',
      '/datenschutz/',
      '/en/',
      '/en/features/',
      '/faq/',
      '/features/',
      '/impressum/',
      '/kontakt/',
      '/privatsphaere/',
    ],
  );
});

test('hreflang alternates are strictly reciprocal between DE and EN pages', () => {
  for (const [source, target] of Object.entries(alternateRoutes) as Array<[Route, Route]>) {
    assert.ok(Object.hasOwn(routes, source), `missing source route ${source}`);
    assert.ok(Object.hasOwn(routes, target), `missing target route ${target}`);
    assert.equal(alternateRoutes[target], source, `${source} <-> ${target} must be reciprocal`);
  }
});
