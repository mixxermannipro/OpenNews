export const ICON_COLORS = {
  darkTile: '#2A2A2A',
  lightTile: '#F6F5F2',
  tintedTile: '#2A2A2A',
  inkBarsDark: '#6E7784',
  inkBarsLight: '#DCE2EA',
};

export const THEMES = {
  dark: {
    tile: '#2A2A2A',
    leftStart: '#C9D1DC',
    leftEnd: '#E8EDF3',
    rightStart: '#BCC5D1',
    rightEnd: '#E2E7EE',
    ribbonStart: '#FFFFFF',
    ribbonEnd: '#DFE5EE',
    ink: '#6B7482',
    creaseShadow: 'rgba(15, 18, 24, 0.24)',
  },
  light: {
    tile: '#F6F5F2',
    leftStart: '#232833',
    leftEnd: '#353D4C',
    rightStart: '#1D222C',
    rightEnd: '#303846',
    ribbonStart: '#3F4859',
    ribbonEnd: '#1E232E',
    ink: '#DCE1E8',
    creaseShadow: 'rgba(10, 12, 18, 0.30)',
  },
  tinted: {
    tile: '#2A2A2A',
    leftStart: '#A6ADB8',
    leftEnd: '#C4CAD4',
    rightStart: '#99A0AC',
    rightEnd: '#BFC5CF',
    ribbonStart: '#E8ECF2',
    ribbonEnd: '#C4CAD4',
    ink: '#5A616C',
    creaseShadow: 'rgba(15, 18, 24, 0.22)',
  },
};

export const MARK_GEOMETRY = {
  // Left back flap of folded newspaper N
  leftFlap: [
    [114, 142],
    [214, 142],
    [214, 344],
    [114, 384],
  ],
  leftFlapRadius: 16,
  // Left flap detail bars (two headline strokes + thumbnail card)
  leftBar1: [
    [134, 236],
    [194, 222],
  ],
  leftBar2: [
    [134, 262],
    [194, 248],
  ],
  leftCard: [
    [134, 288],
    [194, 274],
    [194, 326],
    [134, 342],
  ],
  leftCardRadius: 8,

  // Right back flap of folded newspaper N
  rightFlap: [
    [298, 168],
    [398, 128],
    [398, 370],
    [298, 370],
  ],
  rightFlapRadius: 16,
  // Right flap headline strokes
  rightBar1: [
    [318, 198],
    [378, 174],
  ],
  rightBar2: [
    [318, 224],
    [378, 200],
  ],
  rightBar3: [
    [318, 250],
    [378, 226],
  ],

  // Soft fold shadow cast onto flaps behind front diagonal ribbon
  ribbonShadow: [
    [116, 148],
    [216, 146],
    [398, 358],
    [300, 374],
  ],
  // Crisp 4-corner parallelogram front diagonal ribbon flush with left top & right bottom folds
  ribbon: [
    [114, 142],
    [210, 142],
    [398, 370],
    [302, 370],
  ],
  ribbonRadius: 16,
  barWidth: 11,
};

function roundPts(points, offsetX = 0, offsetY = 0, scale = 1) {
  return points.map(([x, y]) => [
    +(offsetX + x * scale).toFixed(2),
    +(offsetY + y * scale).toFixed(2),
  ]);
}

function roundedPolyPath(points, radius) {
  const n = points.length;
  const segments = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];
    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const r = Math.min(radius, l1 * 0.42, l2 * 0.42);
    const pStart = [curr[0] + (v1x / l1) * r, curr[1] + (v1y / l1) * r];
    const pEnd = [curr[0] + (v2x / l2) * r, curr[1] + (v2y / l2) * r];
    if (i === 0) {
      segments.push(`M${pStart[0].toFixed(2)},${pStart[1].toFixed(2)}`);
    } else {
      segments.push(`L${pStart[0].toFixed(2)},${pStart[1].toFixed(2)}`);
    }
    segments.push(
      `Q${curr[0].toFixed(2)},${curr[1].toFixed(2)} ${pEnd[0].toFixed(2)},${pEnd[1].toFixed(2)}`,
    );
  }
  segments.push('Z');
  return segments.join(' ');
}

function segPath([a, b]) {
  return `M${a[0].toFixed(2)},${a[1].toFixed(2)} L${b[0].toFixed(2)},${b[1].toFixed(2)}`;
}

export function buildMarkPaths({ offsetX = 0, offsetY = 0, scale = 1 } = {}) {
  const tr = pts => roundPts(pts, offsetX, offsetY, scale);
  return {
    leftFlap: roundedPolyPath(tr(MARK_GEOMETRY.leftFlap), MARK_GEOMETRY.leftFlapRadius * scale),
    leftBar1: segPath(tr(MARK_GEOMETRY.leftBar1)),
    leftBar2: segPath(tr(MARK_GEOMETRY.leftBar2)),
    leftCard: roundedPolyPath(tr(MARK_GEOMETRY.leftCard), MARK_GEOMETRY.leftCardRadius * scale),
    rightFlap: roundedPolyPath(tr(MARK_GEOMETRY.rightFlap), MARK_GEOMETRY.rightFlapRadius * scale),
    rightBar1: segPath(tr(MARK_GEOMETRY.rightBar1)),
    rightBar2: segPath(tr(MARK_GEOMETRY.rightBar2)),
    rightBar3: segPath(tr(MARK_GEOMETRY.rightBar3)),
    ribbonShadow: roundedPolyPath(
      tr(MARK_GEOMETRY.ribbonShadow),
      MARK_GEOMETRY.ribbonRadius * scale,
    ),
    ribbon: roundedPolyPath(tr(MARK_GEOMETRY.ribbon), MARK_GEOMETRY.ribbonRadius * scale),
    strokeWidth: +(MARK_GEOMETRY.barWidth * scale).toFixed(2),
  };
}

export function buildSourceSvg({ variant = 'dark', size = 512, transparentBg = false } = {}) {
  const theme = THEMES[variant] ?? THEMES.dark;
  const p = buildMarkPaths();
  const bg = transparentBg
    ? ''
    : `\n  <rect width="${size}" height="${size}" rx="${Math.round(size * 0.21875)}" fill="${theme.tile}" />`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="leftGrad" x1="114" y1="142" x2="214" y2="384" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${theme.leftStart}" />
      <stop offset="1" stop-color="${theme.leftEnd}" />
    </linearGradient>
    <linearGradient id="rightGrad" x1="298" y1="128" x2="398" y2="370" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${theme.rightStart}" />
      <stop offset="1" stop-color="${theme.rightEnd}" />
    </linearGradient>
    <linearGradient id="ribbonGrad" x1="114" y1="142" x2="398" y2="370" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${theme.ribbonStart}" />
      <stop offset="1" stop-color="${theme.ribbonEnd}" />
    </linearGradient>
  </defs>${bg}
  <path d="${p.leftFlap}" fill="url(#leftGrad)" />
  <path d="${p.leftBar1}" stroke="${theme.ink}" stroke-width="${p.strokeWidth}" stroke-linecap="round" />
  <path d="${p.leftBar2}" stroke="${theme.ink}" stroke-width="${p.strokeWidth}" stroke-linecap="round" />
  <path d="${p.leftCard}" fill="${theme.ink}" />
  <path d="${p.rightFlap}" fill="url(#rightGrad)" />
  <path d="${p.rightBar1}" stroke="${theme.ink}" stroke-width="${p.strokeWidth}" stroke-linecap="round" />
  <path d="${p.rightBar2}" stroke="${theme.ink}" stroke-width="${p.strokeWidth}" stroke-linecap="round" />
  <path d="${p.rightBar3}" stroke="${theme.ink}" stroke-width="${p.strokeWidth}" stroke-linecap="round" />
  <path d="${p.ribbonShadow}" fill="${theme.creaseShadow}" />
  <path d="${p.ribbon}" fill="url(#ribbonGrad)" />
</svg>
`;
}

export function buildAdaptiveFaviconSvg() {
  const p = buildMarkPaths();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <style>
    .tile { fill: #F6F5F2; }
    .flap-l { fill: #232833; }
    .flap-r { fill: #1D222C; }
    .ribbon { fill: #3A4252; }
    .detail { fill: #DCE1E8; stroke: #DCE1E8; }
    .crease { fill: rgba(10, 12, 18, 0.28); }
    @media (prefers-color-scheme: dark) {
      .tile { fill: #2A2A2A; }
      .flap-l { fill: #D5DCE6; }
      .flap-r { fill: #C8D0DC; }
      .ribbon { fill: #FFFFFF; }
      .detail { fill: #6B7482; stroke: #6B7482; }
      .crease { fill: rgba(15, 18, 24, 0.24); }
    }
  </style>
  <rect class="tile" width="512" height="512" rx="112" />
  <path class="flap-l" d="${p.leftFlap}" />
  <path class="detail" d="${p.leftBar1}" stroke-width="${p.strokeWidth}" stroke-linecap="round" fill="none" />
  <path class="detail" d="${p.leftBar2}" stroke-width="${p.strokeWidth}" stroke-linecap="round" fill="none" />
  <path class="detail" stroke="none" d="${p.leftCard}" />
  <path class="flap-r" d="${p.rightFlap}" />
  <path class="detail" d="${p.rightBar1}" stroke-width="${p.strokeWidth}" stroke-linecap="round" fill="none" />
  <path class="detail" d="${p.rightBar2}" stroke-width="${p.strokeWidth}" stroke-linecap="round" fill="none" />
  <path class="detail" d="${p.rightBar3}" stroke-width="${p.strokeWidth}" stroke-linecap="round" fill="none" />
  <path class="crease" d="${p.ribbonShadow}" />
  <path class="ribbon" d="${p.ribbon}" />
</svg>
`;
}

// Single-color silhouette with crisp origami separation slits inside 66dp circle of 108dp adaptive layer
function monochromeShapes(factor = 0.72) {
  const scale = (108 / 512) * factor;
  const offset = 54 * (1 - factor);
  const s = pts =>
    pts.map(([x, y]) => [+(offset + x * scale).toFixed(2), +(offset + y * scale).toFixed(2)]);
  // Left flap trimmed back 14px before diagonal edge, Right flap trimmed after diagonal edge -> crisp negative crease slits
  return {
    left: roundedPolyPath(
      s([
        [114, 182],
        [184, 260],
        [184, 356],
        [114, 384],
      ]),
      12 * scale,
    ),
    right: roundedPolyPath(
      s([
        [328, 156],
        [398, 128],
        [398, 328],
        [328, 246],
      ]),
      12 * scale,
    ),
    ribbon: roundedPolyPath(
      s([
        [114, 142],
        [210, 142],
        [398, 370],
        [302, 370],
      ]),
      16 * scale,
    ),
  };
}

export function buildMonochromeSvg() {
  const m = monochromeShapes(0.72);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" fill="none">
  <path d="${m.left}" fill="#FFFFFF" />
  <path d="${m.right}" fill="#FFFFFF" />
  <path d="${m.ribbon}" fill="#FFFFFF" />
</svg>
`;
}

export function buildAndroidBackgroundXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#2A2A2A"
        android:pathData="M0,0H108V108H0Z" />
</vector>
`;
}

export function buildAndroidForegroundXml() {
  const factor = 0.72;
  const scale = (108 / 512) * factor;
  const offset = 54 * (1 - factor);
  const p = buildMarkPaths({ offsetX: offset, offsetY: offset, scale });
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#DDE3EC"
        android:pathData="${p.leftFlap}" />
    <path
        android:strokeColor="#6B7482"
        android:strokeWidth="${p.strokeWidth}"
        android:strokeLineCap="round"
        android:pathData="${p.leftBar1}" />
    <path
        android:strokeColor="#6B7482"
        android:strokeWidth="${p.strokeWidth}"
        android:strokeLineCap="round"
        android:pathData="${p.leftBar2}" />
    <path
        android:fillColor="#6B7482"
        android:pathData="${p.leftCard}" />
    <path
        android:fillColor="#CED6E2"
        android:pathData="${p.rightFlap}" />
    <path
        android:strokeColor="#6B7482"
        android:strokeWidth="${p.strokeWidth}"
        android:strokeLineCap="round"
        android:pathData="${p.rightBar1}" />
    <path
        android:strokeColor="#6B7482"
        android:strokeWidth="${p.strokeWidth}"
        android:strokeLineCap="round"
        android:pathData="${p.rightBar2}" />
    <path
        android:strokeColor="#6B7482"
        android:strokeWidth="${p.strokeWidth}"
        android:strokeLineCap="round"
        android:pathData="${p.rightBar3}" />
    <path
        android:fillColor="#380F1218"
        android:pathData="${p.ribbonShadow}" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="${p.ribbon}" />
</vector>
`;
}

export function buildAndroidMonochromeXml() {
  const m = monochromeShapes(0.72);
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="${m.left}" />
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="${m.right}" />
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="${m.ribbon}" />
</vector>
`;
}

export function buildAndroidAdaptiveIconXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;
}
