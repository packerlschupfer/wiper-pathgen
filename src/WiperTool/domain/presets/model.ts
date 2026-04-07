import type { PadProperties } from '@/WiperTool/domain/pads';
import type { WipingSequence } from '@/WiperTool/domain/wipingSequence';
import { makeWipingStepPoint } from '@/WiperTool/domain/wipingSequence';
import type { Point } from '@/WiperTool/lib/geometry';

export type PresetKey = 'zigzag' | 'zigzag-bidi' | 'hilbert' | 'spiral' | 'crosshatch' | 'ultimate' | 'between-bristles' | 'row-channels';

export const presetDefinitions: { key: PresetKey; label: string }[] = [
  { key: 'ultimate', label: 'Ultimate Wipe' },
  { key: 'zigzag-bidi', label: 'Bi-Diagonal ZigZag' },
  { key: 'hilbert', label: 'Stretched Hilbert' },
  { key: 'crosshatch', label: 'Crosshatch' },
  { key: 'spiral', label: 'Spiral' },
  { key: 'between-bristles', label: 'Between Bristles (14x3)' },
  { key: 'row-channels', label: 'Row Channels (2 lines)' },
];

type PadGeometry = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  marginX: number;
  marginY: number;
  usableWidth: number;
  usableHeight: number;
};

const marginRatio = 0.05;

const getPadGeometry = (pad: PadProperties): PadGeometry => {
  const left = Math.round(pad.width * -1);
  const right = 0;
  const top = 0;
  const bottom = Math.round(pad.height * -1);

  const width = Math.round(pad.width);
  const height = Math.round(pad.height);
  const marginX = width * marginRatio;
  const marginY = height * marginRatio;

  return {
    left,
    right,
    top,
    bottom,
    width,
    height,
    marginX,
    marginY,
    usableWidth: width - marginX * 2,
    usableHeight: height - marginY * 2,
  };
};

const mapNormalizedToPad = (geom: PadGeometry, nx: number, ny: number): Point => ({
  x: Math.round(geom.left + geom.marginX + nx * geom.usableWidth),
  y: Math.round(geom.top - (geom.marginY + ny * geom.usableHeight)),
});

const buildZigZag = (geom: PadGeometry, startBottomFirst = false): Point[] => {
  const pts: Point[] = [];
  for (let x = geom.left + geom.width * 0.05; x <= geom.right - geom.width * 0.05; x += geom.width * 0.1) {
    const firstY = startBottomFirst ? geom.bottom + geom.height * 0.2 : geom.top - geom.height * 0.2;
    const secondY = startBottomFirst ? geom.top - geom.height * 0.2 : geom.bottom + geom.height * 0.2;
    pts.push({ x: Math.round(x), y: Math.round(firstY) });
    pts.push({ x: Math.round(x + geom.width * 0.05), y: Math.round(secondY) });
  }
  return pts;
};

const buildEdgeScrapes = (geom: PadGeometry): Point[] => {
  const insetX = geom.marginX * 0.5;
  const upperY = geom.top - geom.marginY * 0.2;
  const lowerY = geom.bottom + geom.marginY * 0.2;

  return [
    { x: Math.round(geom.left + insetX), y: Math.round(upperY) },
    { x: Math.round(geom.right - insetX), y: Math.round(upperY) },
    { x: Math.round(geom.right - insetX), y: Math.round(lowerY) },
    { x: Math.round(geom.left + insetX), y: Math.round(lowerY) },
  ];
};

const buildCenteredCrosshatch = (geom: PadGeometry, rows: number, cols: number, insetRatio = 0.35): Point[] => {
  const usableX = geom.usableWidth * (1 - insetRatio * 2);
  const usableY = geom.usableHeight * (1 - insetRatio * 2);
  const startX = geom.left + geom.marginX + geom.usableWidth * insetRatio;
  const startY = geom.top - (geom.marginY + geom.usableHeight * insetRatio);

  const mapLocal = (nx: number, ny: number): Point => ({
    x: Math.round(startX + nx * usableX),
    y: Math.round(startY - ny * usableY),
  });

  const pts: Point[] = [];
  for (let i = 0; i < rows; i += 1) {
    const ny = i / (rows - 1);
    const start = mapLocal(0, ny);
    const end = mapLocal(1, ny);
    pts.push(i % 2 === 0 ? start : end, i % 2 === 0 ? end : start);
  }
  for (let i = 0; i < cols; i += 1) {
    const nx = i / (cols - 1);
    const start = mapLocal(nx, 0);
    const end = mapLocal(nx, 1);
    pts.push(i % 2 === 0 ? start : end, i % 2 === 0 ? end : start);
  }
  return pts;
};

const buildHilbertCurve = (geom: PadGeometry, order: number): Point[] => {
  const size = 1 << order;
  const maxIndex = size * size;

  const rot = (n: number, x: number, y: number, rx: number, ry: number) => {
    if (ry === 0) {
      if (rx === 1) {
        x = n - 1 - x;
        y = n - 1 - y;
      }
      const t = x;
      x = y;
      y = t;
    }
    return { x, y };
  };

  const d2xy = (n: number, d: number) => {
    let t = d;
    let x = 0;
    let y = 0;
    for (let s = 1; s < n; s *= 2) {
      const rx = 1 & Math.floor(t / 2);
      const ry = 1 & (t ^ rx);
      const rotated = rot(s, x, y, rx, ry);
      x = rotated.x + s * rx;
      y = rotated.y + s * ry;
      t = Math.floor(t / 4);
    }
    return { x, y };
  };

  const pts: Point[] = [];
  for (let d = 0; d < maxIndex; d += 1) {
    const { x, y } = d2xy(size, d);
    const nx = x / (size - 1);
    const ny = y / (size - 1);
    pts.push(mapNormalizedToPad(geom, nx, ny));
  }
  return pts;
};

const buildRectSpiral = (geom: PadGeometry, loops: number): Point[] => {
  const xMinStart = geom.left + geom.marginX;
  const xMaxStart = geom.right - geom.marginX;
  const yTopStart = geom.top - geom.marginY;
  const yBottomStart = geom.bottom + geom.marginY;
  const stepX = (xMaxStart - xMinStart) / (loops * 2);
  const stepY = (yTopStart - yBottomStart) / (loops * 2);

  const pts: Point[] = [];
  let xMin = xMinStart;
  let xMax = xMaxStart;
  let yTop = yTopStart;
  let yBottom = yBottomStart;

  for (let i = 0; i < loops; i += 1) {
    pts.push(
      { x: Math.round(xMin), y: Math.round(yTop) },
      { x: Math.round(xMax), y: Math.round(yTop) },
      { x: Math.round(xMax), y: Math.round(yBottom) },
      { x: Math.round(xMin), y: Math.round(yBottom) },
    );
    xMin += stepX;
    xMax -= stepX;
    yTop -= stepY;
    yBottom += stepY;
  }
  return pts;
};

const buildCrosshatch = (geom: PadGeometry, rows: number, cols: number): Point[] => {
  const pts: Point[] = [];
  for (let i = 0; i < rows; i += 1) {
    const ny = i / (rows - 1);
    const start = mapNormalizedToPad(geom, 0, ny);
    const end = mapNormalizedToPad(geom, 1, ny);
    if (i % 2 === 0) {
      pts.push(start, end);
    } else {
      pts.push(end, start);
    }
  }

  for (let i = 0; i < cols; i += 1) {
    const nx = i / (cols - 1);
    const start = mapNormalizedToPad(geom, nx, 0);
    const end = mapNormalizedToPad(geom, nx, 1);
    if (i % 2 === 0) {
      pts.push(start, end);
    } else {
      pts.push(end, start);
    }
  }

  return pts;
};

/**
 * Generate a path between bristle rows and columns using direct pad coordinates.
 *
 * Layout: 14x3, 2mm bristles, gaps 0.569mm(X)/0.5mm(Y), edges 1mm(X)/0.35mm(Y)
 */
const buildBetweenBristles = (
  geom: PadGeometry,
  cols = 14, rows = 3,
): Point[] => {
  const pts: Point[] = [];
  const g = geom;

  // END sequence (plays LAST after path is reversed):
  // After the vertical serpentine ends at v0 yTop = (-34165, -175),
  // trace a rectangle through safe gap channels:
  //   LEFT to outside-left pass → DOWN to bottom-edge gap →
  //   RIGHT to gap-0 (v0 x) → UP to top-edge gap
  // - x=-36735 = 285µm left of col 1 (matching inner gap geometry)
  // - x=-34165 = center of gap 0 (between col 1 and col 2) = v0 x
  // - y=-175 = top-edge gap center, y=-7525 = bottom-edge gap center
  // Pushed in REVERSE playback order (whole path is reversed at the end):
  pts.push({ x: -34165, y: -175 });    // 4. UP — final position
  pts.push({ x: -34165, y: -7525 });   // 3. RIGHT
  pts.push({ x: -36735, y: -7525 });   // 2. DOWN
  pts.push({ x: -36735, y: -175 });    // 1. LEFT — first move of end sequence

  // Vertical serpentine: 13 lines through column gaps
  // End points sit in the 0.35mm edge gap above row 1 / below row 3.
  // Pad coords: top=0, bottom=-7700. Row 1 starts at y=-350, Row 3 ends at y=-7350.
  // Center of top edge gap = -175, center of bottom edge gap = -7525.
  const yTop = -175;
  const yBot = -7525;
  // X range: bristle area only (1.05mm edge gap on each side)
  const edgeXum = 1050;
  const xL = g.left + edgeXum;
  const xR = g.right - edgeXum;

  // 13 column gaps between 14 bristles
  // Gap c is at position: (c+1)*bristle + c*gapX + gapX/2 from bristle area start
  // bristle=2000um, gapX=569um, total bristle area = 14*2000 + 13*569 = 35397um
  const bristleW = 2000;
  const gapXum = 569;
  for (let c = 0; c < cols - 1; c++) {
    const posFromLeft = (c + 1) * bristleW + c * gapXum + Math.round(gapXum / 2);
    const x = xL + posFromLeft;
    if (c % 2 === 0) {
      pts.push({ x, y: yTop });
      pts.push({ x, y: yBot });
    } else {
      pts.push({ x, y: yBot });
      pts.push({ x, y: yTop });
    }
  }

  // Horizontal passes at the 2 row gaps — exact gap centers
  // Row 1 ends at y=2.350 from top, row 2 starts at 2.850 → gap1 center = 2.600 from top
  // Row 2 ends at y=4.850 from top, row 3 starts at 5.350 → gap2 center = 5.100 from top
  // In pad coords (top=0, bottom=-7700): y_rel = -gap_center
  const y1 = -2600;  // upper gap (between row 1 and row 2)
  const y2 = -5100;  // lower gap (between row 2 and row 3)
  // Horizontal endpoints AND outside vertical passes:
  // Match the inner column-gap geometry — inside verticals sit gapX/2 = 285µm
  // from each adjacent bristle, so outside passes should also be 285µm from the
  // outermost bristles (col 1 left edge / col 14 right edge).
  // col 1 left edge = g.left + 1050 → outside-left = g.left + 1050 - 285 = g.left + 765
  // col 14 right edge = g.right - 1050 → outside-right = g.right - 1050 + 285 = g.right - 765
  const xL2 = g.left + 765;
  const xR2 = g.right - 765;

  // Bridge the last vertical (v12 yBot in the right column gap) to the first
  // horizontal pass via the safe right-edge gap and bottom-edge gap, so we
  // don't drag the nozzle diagonally across the bristles.
  pts.push({ x: xR2, y: yBot });

  pts.push({ x: xR2, y: y1 });
  pts.push({ x: xL2, y: y1 });
  pts.push({ x: xL2, y: y2 });
  pts.push({ x: xR2, y: y2 });

  // START sequence (plays FIRST after path is reversed):
  // Begin 2 bristle pitches above the current start (xR2, y2) = (-500, -5100),
  // i.e. at (-500, -100) — top of right-edge gap. Then the path naturally
  // continues 2 br DOWN to (xR2, y2) and on through the rest.
  pts.push({ x: xR2, y: -100 });

  return pts;
};

export const generatePresetSequence = (presetKey: PresetKey, pad: PadProperties): WipingSequence => {
  const padGeometry = getPadGeometry(pad);
  const path: Point[] = (() => {
    switch (presetKey) {
      case 'zigzag':
        return buildZigZag(padGeometry);
      case 'zigzag-bidi':
        return [...buildZigZag(padGeometry), ...buildZigZag(padGeometry, true)];
      case 'ultimate': {
        const forward = buildZigZag(padGeometry);
        const reverse = buildZigZag(padGeometry, true);
        const edgeScrapes = buildEdgeScrapes(padGeometry);
        const centerCrosshatch = buildCenteredCrosshatch(padGeometry, 3, 3);
        return [...forward, ...reverse, ...edgeScrapes, ...centerCrosshatch];
      }
      case 'hilbert':
        return buildHilbertCurve(padGeometry, 4);
      case 'spiral':
        return buildRectSpiral(padGeometry, 5);
      case 'crosshatch':
        return buildCrosshatch(padGeometry, 6, 6);
      case 'between-bristles':
        return buildBetweenBristles(padGeometry, 14, 3);
      case 'row-channels': {
        // 2 horizontal lines at exact gap centers between bristle rows
        // Pad coords: left=-width, right=0, top=0, bottom=-height
        // Bristle layout: edgeY=350, bristle=2000, gapY=500
        // Gap 1 center: 350 + 2000 + 250 = 2600um from top
        // Gap 2 center: 350 + 2000 + 500 + 2000 + 250 = 5100um from top
        const g = padGeometry;
        const xL = g.left + 500;
        const xR = g.right - 500;
        // Gap centers as fraction from bottom:
        // Gap 1 (upper, between row 0-1): 5100/7700 = 0.662 from bottom
        // Gap 2 (lower, between row 1-2): 2600/7700 = 0.338 from bottom
        const y1 = g.bottom + Math.round(g.height * 0.64);  // upper gap - good
        const y2 = g.bottom + Math.round(g.height * 0.37);
        return [
          { x: xL, y: y1 },
          { x: xR, y: y1 },
          { x: xR, y: y2 },
          { x: xL, y: y2 },
        ];
      }
      default:
        return [];
    }
  })();

  return [...path].reverse().map((point) => makeWipingStepPoint(point));
};
