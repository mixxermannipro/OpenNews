import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPECTED_LICENSE, findBareLicenseIds } from './licenseConsistency.mjs';

test('findBareLicenseIds flags AGPL-3.0 without -or-later', () => {
  assert.equal(findBareLicenseIds('Open Source (AGPL-3.0) · free').length, 1);
  assert.equal(findBareLicenseIds('Open Source (AGPL-3.0-or-later)').length, 0);
  assert.equal(findBareLicenseIds('no license here').length, 0);
});

test('expected license identifier is the canonical one', () => {
  assert.equal(EXPECTED_LICENSE, 'AGPL-3.0-or-later');
});
