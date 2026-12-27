export const DAY_STREET_SOURCE =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123040_f513c6f7-07d8-410f-a6de-4545268d7e1f.png";
export const NIGHT_STREET_SOURCE =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123132_feb5ca9b-fc48-4930-80a0-a8f2fb824330.png";
export const FACADE_SOURCE =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063353_1267b8e6-3e85-4dde-b424-1647f0a4de2e.png";
export const LEDGE_BAND_SOURCE =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063406_591aa9e3-ad36-4e74-9aa7-01de368920f9.png";

const WIDTH_BUCKETS = [1280, 1600, 1920, 2496] as const;

function pickWidthBucket(targetPx: number): number {
  for (const bucket of WIDTH_BUCKETS) {
    if (bucket >= targetPx) return bucket;
  }
  return 2496;
}

export function buildHiggsProxyUrl(sourceUrl: string, width: number): string {
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(sourceUrl)}&q=85&w=${width}`;
}

export function computeAssetUrls(W: number, H: number, dpr: number) {
  const scale = Math.min(dpr || 1, 2);
  const streetCssW = Math.max(W, H * 1.33 * 1.506);
  const facadeCssW = Math.max(W, H * 1.5);
  const bandCssW = W;

  const streetW = Math.min(2048, pickWidthBucket(streetCssW * scale));
  const facadeW = pickWidthBucket(facadeCssW * scale);
  const bandW = pickWidthBucket(bandCssW * scale);

  return {
    dayStreet: buildHiggsProxyUrl(DAY_STREET_SOURCE, streetW),
    nightStreet: buildHiggsProxyUrl(NIGHT_STREET_SOURCE, streetW),
    facade: buildHiggsProxyUrl(FACADE_SOURCE, facadeW),
    ledgeBand: buildHiggsProxyUrl(LEDGE_BAND_SOURCE, bandW),
  };
}

export interface StreetPieceSpec {
  id: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
  u0: number;
  u1: number;
  uStart: number;
  uEnd: number;
  drawOrder: number;
}

// Ordered in draw order from inner (back) to outer (front)
export const STREET_PIECES: StreetPieceSpec[] = [
  { id: "E", u0: 0.372, u1: 0.628, uStart: 0.372, uEnd: 0.628, drawOrder: 0 },
  { id: "D", u0: 0.35, u1: 0.372, uStart: 0.35, uEnd: 0.372, drawOrder: 1 },
  { id: "F", u0: 0.628, u1: 0.76, uStart: 0.628, uEnd: 0.76, drawOrder: 2 },
  { id: "C", u0: 0.325, u1: 0.35, uStart: 0.325, uEnd: 0.35, drawOrder: 3 },
  { id: "G", u0: 0.76, u1: 0.805, uStart: 0.76, uEnd: 0.805, drawOrder: 4 },
  { id: "B", u0: 0.2045, u1: 0.325, uStart: 0.2045, uEnd: 0.325, drawOrder: 5 },
  { id: "A", u0: 0, u1: 0.2045, uStart: -0.09, uEnd: 0.2045, drawOrder: 6 },
  { id: "H", u0: 0.805, u1: 1.0, uStart: 0.805, uEnd: 1.09, drawOrder: 7 },
];

export interface PieceMotionMetrics {
  spec: StreetPieceSpec;
  travel: number;
  side: 1 | -1 | 0; // +1 for left pieces starting +travel, -1 for right pieces starting -travel
  lead: number;
}

export interface HeroGeometry {
  W: number;
  H: number;
  ph: number;
  pw: number;
  px: number;
  fw: number;
  fh: number;
  gap: number;
  halfW: number;
  leftFacadeImgLeft: number;
  rightFacadeImgLeft: number;
  facadeImgTop: number;
  bandH: number;
  titleSize: number;
  titleTop: number;
  pieces: PieceMotionMetrics[];
}

export function computeHeroGeometry(W: number, H: number): HeroGeometry {
  const safeW = Math.max(1, W);
  const safeH = Math.max(1, H);

  const ph = Math.max(safeW / 1.506, 1.33 * safeH);
  const pw = 1.506 * ph;
  const px = (safeW - pw) / 2;

  const fw = Math.max(safeW, 1.5 * safeH);
  const fh = fw / 1.5;

  const gap = (8.5 / 664) * safeW;
  const halfW = safeW / 2 - gap;
  const leftFacadeImgLeft = safeW / 2 - gap - fw / 2;
  const rightFacadeImgLeft = -fw / 2;
  const facadeImgTop = (safeH - fh) / 2;

  const bandH = (1 - 0.799 + 0.03) * safeH;
  const titleSize = Math.min(0.118 * safeH, 0.105 * safeW);
  const titleTop = (1 - 0.799) * safeH * 0.56 - titleSize / 2;

  const pieces: PieceMotionMetrics[] = STREET_PIECES.map((spec) => {
    const worldLeft = px + spec.u0 * pw;
    const worldRight = px + spec.u1 * pw;
    const containsCenter = worldLeft <= safeW * 0.5 && worldRight >= safeW * 0.5;

    if (containsCenter) {
      return { spec, travel: 0, side: 0, lead: 0 };
    }

    const onLeft = Math.max(0, worldLeft);
    const onRight = Math.min(safeW, worldRight);
    const midPx = onRight > onLeft ? (onLeft + onRight) * 0.5 : (worldLeft + worldRight) * 0.5;
    const c = midPx / safeW;
    const travel = 0.93 * Math.abs(c - 0.5) * safeW;
    const side: 1 | -1 = c < 0.5 ? 1 : -1;
    const lead = Math.max(0, 0.25 * (0.41 - travel / safeW));

    return { spec, travel, side, lead };
  });

  return {
    W: safeW,
    H: safeH,
    ph,
    pw,
    px,
    fw,
    fh,
    gap,
    halfW,
    leftFacadeImgLeft,
    rightFacadeImgLeft,
    facadeImgTop,
    bandH,
    titleSize,
    titleTop,
    pieces,
  };
}

// 30 fps lookup tables measured frame by frame from reference reel
export const INTRO_HOLD_SECONDS = 0.4;
export const INTRO_DURATION_SECONDS = 1.17;

export const FACADE_S_TABLE = [
  0, 0, 1, 2, 3, 6, 10, 15, 22, 30, 40, 51, 64, 79, 95, 112, 129, 148,
  166.5, 185, 203.5, 222, 240.5, 259, 277.5, 296, 314.5, 333, 351.5,
].map((v) => v / 664);

export const PIECE_P_TABLE = [
  0, 0.005, 0.012, 0.019, 0.021, 0.03, 0.043, 0.061, 0.082, 0.109, 0.141, 0.176,
  0.216, 0.261, 0.308, 0.358, 0.41, 0.464, 0.518, 0.573, 0.626, 0.678, 0.727,
  0.773, 0.814, 0.852, 0.885, 0.915, 0.938, 0.958, 0.972, 0.983, 0.992, 0.996,
  0.999, 1,
];

// From frame 113
export const NIGHT_TABLE = [
  0, 0.02, 0.04, 0.05, 0.07, 0.09, 0.11, 0.14, 0.18, 0.21, 0.26, 0.3,
  0.36, 0.41, 0.48, 0.54, 0.6, 0.67, 0.74, 0.79, 0.85, 0.91, 0.98, 1,
];

// From frame 116 (divided by 139.75)
export const PAN_TABLE = [
  0, 0.25, 0.5, 1.25, 2.5, 4.25, 6.5, 9.5, 13.25, 17.5, 22.5, 28.25,
  34.25, 40.75, 47.75, 55.25, 62.75, 70.5, 78.5, 86.5, 94.25, 101.5,
  108.5, 114.75, 120.75, 125.75, 130.25, 133.75, 136.5, 138.5, 139.5, 139.75,
].map((v) => v / 139.75);

// From frame 137
export const LEDGE_TOP_TABLE = [
  1.02, 0.978, 0.95, 0.921, 0.895, 0.871, 0.851, 0.834, 0.818, 0.807, 0.801, 0.799,
];

export function sampleLut(table: readonly number[], indexFloat: number): number {
  if (table.length === 0) return 0;
  if (indexFloat <= 0) return table[0];
  const last = table.length - 1;
  if (indexFloat >= last) return table[last];
  const i0 = Math.floor(indexFloat);
  const t = indexFloat - i0;
  return table[i0] + (table[i0 + 1] - table[i0]) * t;
}

export function riseAtD(d: number): number {
  return Math.min(0.32, 0.022 + 1.02 * Math.pow(Math.abs(d), 1.5));
}
