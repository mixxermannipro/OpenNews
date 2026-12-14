import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { generateIcons } from '../../../scripts/generate-icons.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} must be valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function sha256(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

describe('app icons & multi-platform adaptive assets', () => {
  it('provides all expected PNG assets with exact target dimensions', () => {
    const expectedPngs: Array<[string, number, number]> = [
      ['public/pwa-192x192.png', 192, 192],
      ['public/pwa-512x512.png', 512, 512],
      ['public/pwa-maskable-512x512.png', 512, 512],
      ['public/apple-touch-icon.png', 180, 180],
      ['public/logo.png', 512, 512],
      ['apps/website/public/icon-192.png', 192, 192],
      ['apps/website/public/icon-512.png', 512, 512],
      ['apps/website/public/apple-touch-icon.png', 180, 180],
      ['native/android/icon-res/mipmap-mdpi/ic_launcher.png', 48, 48],
      ['native/android/icon-res/mipmap-hdpi/ic_launcher.png', 72, 72],
      ['native/android/icon-res/mipmap-xhdpi/ic_launcher.png', 96, 96],
      ['native/android/icon-res/mipmap-xxhdpi/ic_launcher.png', 144, 144],
      ['native/android/icon-res/mipmap-xxxhdpi/ic_launcher.png', 192, 192],
      ['native/android/icon-res/mipmap-xxxhdpi/ic_launcher_round.png', 192, 192],
      ['native/android/icon-res/mipmap-xxxhdpi/ic_launcher_foreground.png', 432, 432],
      ['native/ios/AppIcon.appiconset/icon-1024-any.png', 1024, 1024],
      ['native/ios/AppIcon.appiconset/icon-1024-dark.png', 1024, 1024],
      ['native/ios/AppIcon.appiconset/icon-1024-tinted.png', 1024, 1024],
      ['docs/design/images/icon-preview-sheet.png', 760, 500],
    ];

    for (const [relPath, w, h] of expectedPngs) {
      const fullPath = path.join(REPO_ROOT, relPath);
      assert.ok(existsSync(fullPath), `Missing icon asset: ${relPath}`);
      assert.deepEqual(readPngDimensions(fullPath), { width: w, height: h }, relPath);
    }
  });

  it('includes canonical SVGs, neutral #2A2A2A tile, Android monochrome layer, and iOS 18 appearances', () => {
    for (const rel of [
      'assets/icon/source.svg',
      'assets/icon/light.svg',
      'assets/icon/foreground.svg',
      'assets/icon/monochrome.svg',
      'assets/icon/tinted.svg',
      'public/icon.svg',
      'apps/website/public/favicon.svg',
    ]) {
      assert.ok(existsSync(path.join(REPO_ROOT, rel)), `Missing SVG: ${rel}`);
    }

    const darkSource = readFileSync(path.join(REPO_ROOT, 'assets/icon/source.svg'), 'utf8');
    assert.ok(darkSource.includes('#2A2A2A'));
    assert.ok(!darkSource.includes('#020204'));

    const adaptiveSvg = readFileSync(path.join(REPO_ROOT, 'public/icon.svg'), 'utf8');
    assert.ok(adaptiveSvg.includes('prefers-color-scheme: dark'));
    assert.ok(adaptiveSvg.includes('#F6F5F2'));
    assert.ok(adaptiveSvg.includes('#2A2A2A'));

    const launcherXml = readFileSync(
      path.join(REPO_ROOT, 'native/android/icon-res/mipmap-anydpi-v26/ic_launcher.xml'),
      'utf8',
    );
    assert.ok(launcherXml.includes('<background android:drawable="@drawable/ic_launcher_background" />'));
    assert.ok(launcherXml.includes('<foreground android:drawable="@drawable/ic_launcher_foreground" />'));
    assert.ok(launcherXml.includes('<monochrome android:drawable="@drawable/ic_launcher_monochrome" />'));

    const iosContents = JSON.parse(
      readFileSync(path.join(REPO_ROOT, 'native/ios/AppIcon.appiconset/Contents.json'), 'utf8'),
    ) as { images: Array<{ appearances?: Array<{ value?: string }> }> };
    assert.equal(iosContents.images.length, 3);
    const appearances = iosContents.images.map(entry => entry.appearances?.[0]?.value ?? 'any');
    assert.deepEqual(appearances, ['any', 'dark', 'tinted']);
  });

  it('configures separate any & maskable manifest icons and dual theme-color in index.html', () => {
    const viteConfig = readFileSync(path.join(REPO_ROOT, 'vite.config.ts'), 'utf8');
    assert.match(viteConfig, /purpose:\s*'any'/);
    assert.match(viteConfig, /purpose:\s*'maskable'/);
    assert.ok(viteConfig.includes('pwa-maskable-512x512.png'));

    const html = readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    assert.match(html, /media="\(prefers-color-scheme:\s*light\)"[^>]*content="#f6f5f2"/i);
    assert.match(html, /media="\(prefers-color-scheme:\s*dark\)"[^>]*content="#2a2a2a"/i);
    assert.ok(html.includes('href="./icon.svg"'));
  });

  it('reproducibly generates bit-for-bit identical icon hashes across runs', () => {
    const tmpDir = mkdtempSync(path.join(tmpdir(), 'opennews-icons-'));
    try {
      cpSync(path.join(REPO_ROOT, 'assets'), path.join(tmpDir, 'assets'), { recursive: true });
      const written = generateIcons(tmpDir);
      assert.ok(written.length >= 35);
      for (const relPath of written) {
        assert.equal(
          sha256(path.join(tmpDir, relPath)),
          sha256(path.join(REPO_ROOT, relPath)),
          `Non-deterministic hash for ${relPath}`,
        );
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
