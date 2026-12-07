import { deflateSync } from 'node:zlib';
import { MARK_GEOMETRY, THEMES } from './iconGeometry.mjs';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBytes = Buffer.allocUnsafe(4);
  lenBytes.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBytes = Buffer.allocUnsafe(4);
  crcBytes.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBytes, crcInput, crcBytes]);
}

export function encodeRgbaPng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.allocUnsafe(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function parseColor(input) {
  const hex = input.trim();
  if (hex.startsWith('#')) {
    const clean = hex.slice(1);
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    const a = clean.length >= 8 ? Number.parseInt(clean.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  const match = hex.match(/rgba?\(([^)]+)\)/i);
  if (match) {
    const parts = match[1].split(',').map(v => Number.parseFloat(v.trim()));
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts[3] ?? 1];
  }
  return [0, 0, 0, 1];
}

function erodeConvexPolygon(points, radius) {
  if (radius <= 0) return points;
  const n = points.length;
  // Build inward-shifted half-plane lines for clockwise vertices in Y-down coordinates
  const lines = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    // Outward normal for CW Y-down polygon: (dy/len, -dx/len); inward normal is (-dy/len, dx/len)
    const nx = -dy / len;
    const ny = dx / len;
    lines.push({
      px: x1 + nx * radius,
      py: y1 + ny * radius,
      dx,
      dy,
    });
  }
  const result = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i - 1 + n) % n];
    const l2 = lines[i];
    const det = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(det) < 1e-6) {
      result.push([l2.px, l2.py]);
    } else {
      const rx = l2.px - l1.px;
      const ry = l2.py - l1.py;
      const t = (rx * l2.dy - ry * l2.dx) / det;
      result.push([l1.px + t * l1.dx, l1.py + t * l1.dy]);
    }
  }
  return result;
}

function sdPolygon(px, py, pts) {
  const n = pts.length;
  let d = (px - pts[0][0]) ** 2 + (py - pts[0][1]) ** 2;
  let s = 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ex = pts[j][0] - pts[i][0];
    const ey = pts[j][1] - pts[i][1];
    const wx = px - pts[i][0];
    const wy = py - pts[i][1];
    const denom = ex * ex + ey * ey || 1;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / denom));
    const bx = wx - ex * t;
    const by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c0 = py >= pts[i][1];
    const c1 = py < pts[j][1];
    const c2 = ex * wy > ey * wx;
    if ((c0 && c1 && c2) || (!c0 && !c1 && !c2)) {
      s = -s;
    }
  }
  return s * Math.sqrt(d);
}

function sdSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy || 1;
  const h = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  return Math.hypot(wx - vx * h, wy - vy * h);
}

function sdRoundedBox(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - halfW + r;
  const qy = Math.abs(py - cy) - halfH + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function createCanvas(width, height, fill = [0, 0, 0, 0]) {
  const data = Buffer.alloc(width * height * 4);
  if (fill[0] || fill[1] || fill[2] || fill[3]) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = fill[0];
      data[i + 1] = fill[1];
      data[i + 2] = fill[2];
      data[i + 3] = Math.round(fill[3] * 255);
    }
  }
  return { width, height, data };
}

function blendPixel(data, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const srcA = Math.max(0, Math.min(1, alpha));
  const dstA = data[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  const invOutA = 1 / outA;
  data[idx] = Math.round((r * srcA + data[idx] * dstA * (1 - srcA)) * invOutA);
  data[idx + 1] = Math.round((g * srcA + data[idx + 1] * dstA * (1 - srcA)) * invOutA);
  data[idx + 2] = Math.round((b * srcA + data[idx + 2] * dstA * (1 - srcA)) * invOutA);
  data[idx + 3] = Math.round(outA * 255);
}

function fillSdf(canvas, bbox, sdfFn, paintFn, aaWidth = 1.0) {
  const x0 = Math.max(0, Math.floor(bbox.minX - 2));
  const y0 = Math.max(0, Math.floor(bbox.minY - 2));
  const x1 = Math.min(canvas.width - 1, Math.ceil(bbox.maxX + 2));
  const y1 = Math.min(canvas.height - 1, Math.ceil(bbox.maxY + 2));
  const { width, data } = canvas;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5;
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const dist = sdfFn(px, py);
      if (dist >= aaWidth) continue;
      const cov = dist <= -aaWidth ? 1 : 0.5 - (0.5 * dist) / aaWidth;
      const [r, g, b, a] = paintFn(px, py);
      blendPixel(data, (y * width + x) * 4, r, g, b, cov * a);
    }
  }
}

function linearGradientPaint(cStart, cEnd, x0, y0, x1, y1) {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const denom = vx * vx + vy * vy || 1;
  return (px, py) => {
    const t = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / denom));
    return [
      cStart[0] + (cEnd[0] - cStart[0]) * t,
      cStart[1] + (cEnd[1] - cStart[1]) * t,
      cStart[2] + (cEnd[2] - cStart[2]) * t,
      cStart[3] + (cEnd[3] - cStart[3]) * t,
    ];
  };
}

function solidPaint(c) {
  return () => c;
}

function boundsOf(pts, pad = 0) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export function drawMarkOnCanvas(
  canvas,
  { variant = 'dark', offsetX = 0, offsetY = 0, scale = 1, monochromeColor = null } = {},
) {
  const tr = pts => pts.map(([x, y]) => [offsetX + x * scale, offsetY + y * scale]);
  const mapX = x => offsetX + x * scale;
  const mapY = y => offsetY + y * scale;

  if (monochromeColor) {
    const col = parseColor(monochromeColor);
    const parts = [
      {
        poly: erodeConvexPolygon(
          tr([
            [114, 182],
            [184, 260],
            [184, 356],
            [114, 384],
          ]),
          12 * scale,
        ),
        r: 12 * scale,
      },
      {
        poly: erodeConvexPolygon(
          tr([
            [328, 156],
            [398, 128],
            [398, 328],
            [328, 246],
          ]),
          12 * scale,
        ),
        r: 12 * scale,
      },
      {
        poly: erodeConvexPolygon(
          tr([
            [114, 142],
            [210, 142],
            [398, 370],
            [302, 370],
          ]),
          16 * scale,
        ),
        r: 16 * scale,
      },
    ];
    for (const { poly, r } of parts) {
      fillSdf(
        canvas,
        boundsOf(poly, r + 2),
        (px, py) => sdPolygon(px, py, poly) - r,
        solidPaint(col),
      );
    }
    return;
  }

  const theme = THEMES[variant] ?? THEMES.dark;
  const ink = parseColor(theme.ink);
  const crease = parseColor(theme.creaseShadow);

  const leftFlap = erodeConvexPolygon(
    tr(MARK_GEOMETRY.leftFlap),
    MARK_GEOMETRY.leftFlapRadius * scale,
  );
  const leftR = MARK_GEOMETRY.leftFlapRadius * scale;
  fillSdf(
    canvas,
    boundsOf(leftFlap, leftR + 2),
    (px, py) => sdPolygon(px, py, leftFlap) - leftR,
    linearGradientPaint(
      parseColor(theme.leftStart),
      parseColor(theme.leftEnd),
      mapX(114),
      mapY(142),
      mapX(214),
      mapY(384),
    ),
  );

  const barR = (MARK_GEOMETRY.barWidth * scale) / 2;
  for (const bar of [MARK_GEOMETRY.leftBar1, MARK_GEOMETRY.leftBar2]) {
    const [a, b] = tr(bar);
    fillSdf(
      canvas,
      boundsOf([a, b], barR + 2),
      (px, py) => sdSegment(px, py, a[0], a[1], b[0], b[1]) - barR,
      solidPaint(ink),
    );
  }

  const leftCardR = MARK_GEOMETRY.leftCardRadius * scale;
  const leftCard = erodeConvexPolygon(tr(MARK_GEOMETRY.leftCard), leftCardR);
  fillSdf(
    canvas,
    boundsOf(leftCard, leftCardR + 2),
    (px, py) => sdPolygon(px, py, leftCard) - leftCardR,
    solidPaint(ink),
  );

  const rightR = MARK_GEOMETRY.rightFlapRadius * scale;
  const rightFlap = erodeConvexPolygon(tr(MARK_GEOMETRY.rightFlap), rightR);
  fillSdf(
    canvas,
    boundsOf(rightFlap, rightR + 2),
    (px, py) => sdPolygon(px, py, rightFlap) - rightR,
    linearGradientPaint(
      parseColor(theme.rightStart),
      parseColor(theme.rightEnd),
      mapX(298),
      mapY(128),
      mapX(398),
      mapY(370),
    ),
  );

  for (const bar of [MARK_GEOMETRY.rightBar1, MARK_GEOMETRY.rightBar2, MARK_GEOMETRY.rightBar3]) {
    const [a, b] = tr(bar);
    fillSdf(
      canvas,
      boundsOf([a, b], barR + 2),
      (px, py) => sdSegment(px, py, a[0], a[1], b[0], b[1]) - barR,
      solidPaint(ink),
    );
  }

  const ribR = MARK_GEOMETRY.ribbonRadius * scale;
  const shadowPoly = erodeConvexPolygon(tr(MARK_GEOMETRY.ribbonShadow), ribR);
  fillSdf(
    canvas,
    boundsOf(shadowPoly, ribR + 2),
    (px, py) => sdPolygon(px, py, shadowPoly) - ribR,
    solidPaint(crease),
    1.8,
  );

  const ribbonPoly = erodeConvexPolygon(tr(MARK_GEOMETRY.ribbon), ribR);
  fillSdf(
    canvas,
    boundsOf(ribbonPoly, ribR + 2),
    (px, py) => sdPolygon(px, py, ribbonPoly) - ribR,
    linearGradientPaint(
      parseColor(theme.ribbonStart),
      parseColor(theme.ribbonEnd),
      mapX(114),
      mapY(142),
      mapX(398),
      mapY(370),
    ),
  );
}

export function renderSquareIcon({
  size,
  variant = 'dark',
  shape = 'square',
  scaleFactor = 1.0,
  transparentBg = false,
  monochromeColor = null,
}) {
  const theme = THEMES[variant] ?? THEMES.dark;
  const bgColor = transparentBg ? [0, 0, 0, 0] : parseColor(theme.tile);
  const canvas = createCanvas(size, size, shape === 'square' ? bgColor : [0, 0, 0, 0]);

  if (!transparentBg && shape === 'circle') {
    const r = size / 2;
    fillSdf(
      canvas,
      { minX: 0, minY: 0, maxX: size, maxY: size },
      (px, py) => Math.hypot(px - r, py - r) - r,
      solidPaint(bgColor),
    );
  } else if (!transparentBg && shape === 'squircle') {
    const r = size * 0.22;
    const half = size / 2;
    fillSdf(
      canvas,
      { minX: 0, minY: 0, maxX: size, maxY: size },
      (px, py) => sdRoundedBox(px, py, half, half, half, half, r),
      solidPaint(bgColor),
    );
  }

  const scale = (size / 512) * scaleFactor;
  const offset = (size / 2) * (1 - scaleFactor);
  drawMarkOnCanvas(canvas, {
    variant,
    offsetX: offset,
    offsetY: offset,
    scale,
    monochromeColor,
  });

  return encodeRgbaPng(size, size, canvas.data);
}

export function blitRoundedTile(
  destCanvas,
  { x, y, tileSize, variant, shape = 'squircle', scaleFactor = 0.88, bgOverride = null, monochromeColor = null, safeZoneOverlay = false },
) {
  const theme = THEMES[variant] ?? THEMES.dark;
  const bg = parseColor(bgOverride ?? theme.tile);
  const half = tileSize / 2;
  const cx = x + half;
  const cy = y + half;

  if (shape === 'circle') {
    fillSdf(
      destCanvas,
      { minX: x, minY: y, maxX: x + tileSize, maxY: y + tileSize },
      (px, py) => Math.hypot(px - cx, py - cy) - half,
      solidPaint(bg),
    );
  } else if (shape === 'square') {
    fillSdf(
      destCanvas,
      { minX: x, minY: y, maxX: x + tileSize, maxY: y + tileSize },
      (px, py) => sdRoundedBox(px, py, cx, cy, half, half, tileSize * 0.04),
      solidPaint(bg),
    );
  } else {
    fillSdf(
      destCanvas,
      { minX: x, minY: y, maxX: x + tileSize, maxY: y + tileSize },
      (px, py) => sdRoundedBox(px, py, cx, cy, half, half, tileSize * 0.22),
      solidPaint(bg),
    );
  }

  const scale = (tileSize / 512) * scaleFactor;
  const inset = (tileSize * (1 - scaleFactor)) / 2;
  drawMarkOnCanvas(destCanvas, {
    variant,
    offsetX: x + inset,
    offsetY: y + inset,
    scale,
    monochromeColor,
  });

  if (safeZoneOverlay) {
    // 80% safe circle ring indicator in translucent cyan
    const safeR = tileSize * 0.4;
    const strokeW = 1.5;
    fillSdf(
      destCanvas,
      { minX: x, minY: y, maxX: x + tileSize, maxY: y + tileSize },
      (px, py) => Math.abs(Math.hypot(px - cx, py - cy) - safeR) - strokeW / 2,
      solidPaint([56, 189, 248, 0.85]),
    );
  }
}
