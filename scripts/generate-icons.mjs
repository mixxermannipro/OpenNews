import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAdaptiveFaviconSvg,
  buildAndroidAdaptiveIconXml,
  buildAndroidBackgroundXml,
  buildAndroidForegroundXml,
  buildAndroidMonochromeXml,
  buildMonochromeSvg,
  buildSourceSvg,
} from './lib/iconGeometry.mjs';
import { blitRoundedTile, createCanvas, encodeRgbaPng, renderSquareIcon } from './lib/iconRenderer.mjs';

const ANDROID_DENSITIES = [
  { name: 'mdpi', size: 48 },
  { name: 'hdpi', size: 72 },
  { name: 'xhdpi', size: 96 },
  { name: 'xxhdpi', size: 144 },
  { name: 'xxxhdpi', size: 192 },
];

function writeFileEnsureDir(targetPath, data) {
  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, data);
}

function renderPreviewSheetPng() {
  // 3x2 grid of 180px tiles with generous spacing on neutral slate canvas
  const width = 760;
  const height = 500;
  const tileSize = 180;
  const canvas = createCanvas(width, height, [22, 24, 29, 1]);

  const tiles = [
    // Row 1: Dark #2A2A2A squircle, Light #F6F5F2 squircle, Maskable 80% safe-zone square
    { x: 64, y: 46, variant: 'dark', shape: 'squircle', scaleFactor: 0.94 },
    { x: 290, y: 46, variant: 'light', shape: 'squircle', scaleFactor: 0.94 },
    {
      x: 516,
      y: 46,
      variant: 'dark',
      shape: 'square',
      scaleFactor: 0.80,
      safeZoneOverlay: true,
    },
    // Row 2: Android Round Dark, Android Themed Light (Material You), Android Themed Dark
    { x: 64, y: 274, variant: 'dark', shape: 'circle', scaleFactor: 0.72 },
    {
      x: 290,
      y: 274,
      variant: 'light',
      shape: 'squircle',
      scaleFactor: 0.72,
      bgOverride: '#D8E2F3',
      monochromeColor: '#1E3A5F',
    },
    {
      x: 516,
      y: 274,
      variant: 'dark',
      shape: 'squircle',
      scaleFactor: 0.72,
      bgOverride: '#2A2F3A',
      monochromeColor: '#CBD5E6',
    },
  ];

  for (const tile of tiles) {
    blitRoundedTile(canvas, { ...tile, tileSize });
  }
  return encodeRgbaPng(width, height, canvas.data);
}

export function generateIcons(rootDir = fileURLToPath(new URL('..', import.meta.url))) {
  const written = [];
  const write = (relPath, content) => {
    const abs = join(rootDir, relPath);
    writeFileEnsureDir(abs, content);
    written.push(relPath);
  };

  // 1. Canonical SVG sources
  write('assets/icon/source.svg', buildSourceSvg({ variant: 'dark' }));
  write('assets/icon/light.svg', buildSourceSvg({ variant: 'light' }));
  write('assets/icon/foreground.svg', buildSourceSvg({ variant: 'dark', transparentBg: true }));
  write('assets/icon/monochrome.svg', buildMonochromeSvg());
  write('assets/icon/tinted.svg', buildSourceSvg({ variant: 'tinted' }));

  // 2. Web / PWA & Product Website icons
  const adaptiveSvg = buildAdaptiveFaviconSvg();
  const pwa192 = renderSquareIcon({ size: 192, variant: 'dark', shape: 'square', scaleFactor: 0.96 });
  const pwa512 = renderSquareIcon({ size: 512, variant: 'dark', shape: 'square', scaleFactor: 0.96 });
  const maskable512 = renderSquareIcon({
    size: 512,
    variant: 'dark',
    shape: 'square',
    scaleFactor: 0.80,
  });
  const appleTouch = renderSquareIcon({
    size: 180,
    variant: 'dark',
    shape: 'square',
    scaleFactor: 0.92,
  });

  write('public/icon.svg', adaptiveSvg);
  write('public/pwa-192x192.png', pwa192);
  write('public/pwa-512x512.png', pwa512);
  write('public/pwa-maskable-512x512.png', maskable512);
  write('public/apple-touch-icon.png', appleTouch);
  write('public/logo.png', pwa512);

  write('apps/website/public/favicon.svg', adaptiveSvg);
  write('apps/website/public/icon-192.png', pwa192);
  write('apps/website/public/icon-512.png', pwa512);
  write('apps/website/public/apple-touch-icon.png', appleTouch);

  // 3. Android Adaptive VectorDrawables & Legacy Mipmaps
  write('native/android/icon-res/drawable/ic_launcher_background.xml', buildAndroidBackgroundXml());
  write('native/android/icon-res/drawable/ic_launcher_foreground.xml', buildAndroidForegroundXml());
  write('native/android/icon-res/drawable/ic_launcher_monochrome.xml', buildAndroidMonochromeXml());
  write('native/android/icon-res/mipmap-anydpi-v26/ic_launcher.xml', buildAndroidAdaptiveIconXml());
  write(
    'native/android/icon-res/mipmap-anydpi-v26/ic_launcher_round.xml',
    buildAndroidAdaptiveIconXml(),
  );

  for (const { name, size } of ANDROID_DENSITIES) {
    const dir = `native/android/icon-res/mipmap-${name}`;
    const layerSize = Math.round((size * 108) / 48);
    write(
      `${dir}/ic_launcher.png`,
      renderSquareIcon({ size, variant: 'dark', shape: 'squircle', scaleFactor: 0.86 }),
    );
    write(
      `${dir}/ic_launcher_round.png`,
      renderSquareIcon({ size, variant: 'dark', shape: 'circle', scaleFactor: 0.72 }),
    );
    write(
      `${dir}/ic_launcher_foreground.png`,
      renderSquareIcon({
        size: layerSize,
        variant: 'dark',
        transparentBg: true,
        scaleFactor: 0.72,
      }),
    );
  }

  // 4. iOS 18 AppIcon.appiconset (any / dark / tinted)
  write(
    'native/ios/AppIcon.appiconset/icon-1024-any.png',
    renderSquareIcon({ size: 1024, variant: 'light', shape: 'square', scaleFactor: 0.92 }),
  );
  write(
    'native/ios/AppIcon.appiconset/icon-1024-dark.png',
    renderSquareIcon({ size: 1024, variant: 'dark', shape: 'square', scaleFactor: 0.92 }),
  );
  write(
    'native/ios/AppIcon.appiconset/icon-1024-tinted.png',
    renderSquareIcon({ size: 1024, variant: 'tinted', shape: 'square', scaleFactor: 0.92 }),
  );
  write(
    'native/ios/AppIcon.appiconset/Contents.json',
    `${JSON.stringify(
      {
        images: [
          {
            filename: 'icon-1024-any.png',
            idiom: 'universal',
            platform: 'ios',
            size: '1024x1024',
          },
          {
            appearances: [{ appearance: 'luminosity', value: 'dark' }],
            filename: 'icon-1024-dark.png',
            idiom: 'universal',
            platform: 'ios',
            size: '1024x1024',
          },
          {
            appearances: [{ appearance: 'luminosity', value: 'tinted' }],
            filename: 'icon-1024-tinted.png',
            idiom: 'universal',
            platform: 'ios',
            size: '1024x1024',
          },
        ],
        info: {
          author: 'opennews-icon-generator',
          version: 1,
        },
      },
      null,
      2,
    )}\n`,
  );

  // 5. Visual preview sheet
  write('docs/design/images/icon-preview-sheet.png', renderPreviewSheetPng());

  return written;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const generated = generateIcons();
  console.log(`Generated ${generated.length} deterministic icon assets.`);
}
