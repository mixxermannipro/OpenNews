import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateReuseReport } from '../check-reuse.mjs';

const clean = {
  non_compliant: {
    unused_licenses: ['Apache-2.0'],
    missing_licenses: [],
    bad_licenses: [],
    deprecated_licenses: [],
    licenses_without_extension: [],
    read_errors: [],
    missing_copyright_info: [],
    missing_licensing_info: [],
  },
};

test('only the documented historical Apache-2.0 exception is tolerated', () => {
  assert.deepEqual(evaluateReuseReport(clean), []);
});

test('any other REUSE finding fails', () => {
  const dirty = {
    non_compliant: {
      ...clean.non_compliant,
      missing_licenses: [{ license: 'MIT', path: 'a.ts' }],
      unused_licenses: ['Apache-2.0', 'GPL-3.0-only'],
    },
  };
  const problems = evaluateReuseReport(dirty);
  assert.match(problems.join('\n'), /unexpected unused licenses: GPL-3\.0-only/);
  assert.match(problems.join('\n'), /missing licenses: 1/);
});
