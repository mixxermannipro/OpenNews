import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findIncompatible,
  isAgplCompatibleLicense,
  parseLockPackages,
} from './thirdPartyNotices.mjs';

test('permissive licenses are AGPL-compatible, others are not', () => {
  for (const lic of ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'BlueOak-1.0.0']) {
    assert.equal(isAgplCompatibleLicense(lic), true, lic);
  }
  for (const lic of ['UNLICENSED', 'UNKNOWN', 'GPL-3.0-only', 'LicenseRef-Proprietary', undefined]) {
    assert.equal(isAgplCompatibleLicense(lic), false, String(lic));
  }
  assert.equal(isAgplCompatibleLicense('(MIT OR Apache-2.0)'), true);
});

test('parseLockPackages keeps production packages only and excludes the root', () => {
  const lock = {
    packages: {
      '': { name: 'opennews', version: '0.0.0', license: 'AGPL-3.0-or-later' },
      'node_modules/react': { version: '19.0.0', license: 'MIT' },
      'node_modules/react/node_modules/scheduler': { version: '1.0.0', license: 'MIT' },
      'node_modules/vitest': { version: '2.0.0', license: 'MIT', dev: true },
      'node_modules/no-license-pkg': { version: '1.0.0' },
    },
  };
  const packages = parseLockPackages(lock);
  assert.deepEqual(packages, [
    { name: 'no-license-pkg', version: '1.0.0', license: 'UNKNOWN' },
    { name: 'react', version: '19.0.0', license: 'MIT' },
    { name: 'scheduler', version: '1.0.0', license: 'MIT' },
  ]);
  assert.deepEqual(findIncompatible(packages).map((p) => p.name), ['no-license-pkg']);
});
