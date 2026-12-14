import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildVersionPayload, readAppVersion, readGitShortSha } from './lib/appVersion.mjs';

const root = process.cwd();
const websiteDir = join(root, 'apps', 'website');
const outDir = join(root, 'dist-pages');

if (!existsSync(join(websiteDir, 'node_modules'))) {
  execSync('npm --prefix apps/website ci', { stdio: 'inherit' });
}

execSync('npm --prefix apps/website run build', { stdio: 'inherit' });

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(join(websiteDir, 'dist'), outDir, { recursive: true });

execSync('npx vite build --outDir dist-pages/app', {
  stdio: 'inherit',
  env: { ...process.env, VITE_APP_BASE: '/app/' },
});

const headersPath = join(outDir, '_headers');
const existingHeaders = existsSync(headersPath) ? readFileSync(headersPath, 'utf8').trimEnd() : '';
const hasRootCsp = /^\/\*[\s\S]*?^\s*Content-Security-Policy:/m.test(existingHeaders);
const baseHeaders = hasRootCsp
  ? existingHeaders
  : [
      '/*',
      '  X-Content-Type-Options: nosniff',
      '  X-Frame-Options: DENY',
      '  Referrer-Policy: strict-origin-when-cross-origin',
      '  Cross-Origin-Opener-Policy: same-origin',
      '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
      '  Permissions-Policy: camera=(self), microphone=(), geolocation=()',
      "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      existingHeaders ? `\n${existingHeaders}` : '',
    ]
      .filter(Boolean)
      .join('\n');

const appHeaders = `
/app/*
  X-Robots-Tag: noindex, nofollow
  ! Referrer-Policy
  Referrer-Policy: no-referrer
  ! X-Frame-Options
  X-Frame-Options: SAMEORIGIN
  ! Permissions-Policy
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
  ! Content-Security-Policy
  Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self' https: data:; media-src 'self' https: blob:; frame-src https://www.youtube.com https://www.youtube-nocookie.com; frame-ancestors 'self'; connect-src 'self' https:; worker-src 'self' blob:
`;
const { version, versionCode } = readAppVersion(root);
const commit = readGitShortSha(root);
const versionJson = `${JSON.stringify(buildVersionPayload({ version, versionCode, commit }), null, 2)}\n`;
writeFileSync(join(outDir, 'version.json'), versionJson);
writeFileSync(join(outDir, 'app', 'version.json'), versionJson);

const versionHeaders = `
/version.json
  Cache-Control: no-store

/app/version.json
  Cache-Control: no-store

/app/sw.js
  Cache-Control: no-cache

/app/registerSW.js
  Cache-Control: no-cache
`;
const finalHeaders = `${baseHeaders}\n${appHeaders}\n${versionHeaders}`;
writeFileSync(headersPath, finalHeaders);

const redirectsPath = join(outDir, '_redirects');
const existingRedirects = existsSync(redirectsPath) ? readFileSync(redirectsPath, 'utf8') : '';
writeFileSync(redirectsPath, `${existingRedirects.trimEnd()}\n/app /app/ 301\n`);

console.log('Cloudflare Pages bundle built at dist-pages/');
