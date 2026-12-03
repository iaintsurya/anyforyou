import type { ColorRepresentation } from 'three';

/* ------------------------------------------------------------------ */
/*  Palette — midnight botanical garden                               */
/* ------------------------------------------------------------------ */

export const BG_COLOR = 0x080a10;
export const FOG_DENSITY = 0.04;

export const PALETTE: Record<string, ColorRepresentation> = {
  ink: '#fff1e5',
  stem: '#527c55',
  stemLight: '#a0bf86',
  stemDark: '#2d4a30',
  leaf: '#78a878',
  bud: '#3e6b44',
  rose: '#d84962',
  roseDark: '#9b2c40',
  roseLight: '#f19ab5',
  daisy: '#fff1e5',
  daisyCenter: '#eec65d',
  blossom: '#b69bea',
  blossomDark: '#7a53a8',
  starFlower: '#f6e7c9',
  cluster: '#e9a7c3',
  star: '#ffffff',
} as const;

export type FlowerKind = 'rose' | 'daisy' | 'blossom' | 'star' | 'cluster' | 'bud';

/* ------------------------------------------------------------------ */
/*  Deterministic pseudorandom numbers                                */
/* ------------------------------------------------------------------ */

export class RNG {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    let t = (this.state += 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(items: T[]): T {
    return items[Math.floor(this.next() * items.length)]!;
  }
  bool(p: number): boolean {
    return this.next() < p;
  }
}

/* ------------------------------------------------------------------ */
/*  Easing                                                            */
/* ------------------------------------------------------------------ */

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

export const easeInCubic = (t: number): number => t * t * t;

/* gentle settle: small decaying oscillation on top of an ease */
export const easeBloom = (t: number): number => {
  const base = easeInOutCubic(t);
  return base + 0.06 * Math.sin(t * Math.PI * 4) * Math.pow(1 - t, 2);
};

/* ------------------------------------------------------------------ */
/*  Animation timeline                                                */
/* ------------------------------------------------------------------ */

export const TIMELINE = {
  stars: { start: 0.0, dur: 1.2 },
  stems: { start: 1.0, step: 0.18, dur: 2.6 },
  branches: { startOffset: 0.75, dur: 1.8 },
  leaves: { start: 3.0, step: 0.14, dur: 1.5 },
  buds: { start: 5.8, step: 0.14, dur: 1.0 },
  flowers: { start: 8.2, dur: 2.4, span: 6.4 },
  idleFrom: 17.5,
} as const;

/* ------------------------------------------------------------------ */
/*  Responsive composition                                            */
/* ------------------------------------------------------------------ */

export const BREAKPOINT_MOBILE = 640;

export interface StemSpec {
  id: string;
  baseX: number;
  height: number;
  lean: number; // -1 = curves left, 1 = curves right
  topKind: FlowerKind | null;
  topSize: number;
  branches: BranchSpec[];
  leaves: number; // count of leaves along the stem
}

export interface BranchSpec {
  at: number; // fraction along the parent stem (0..1)
  length: number;
  lean: number;
  kind: FlowerKind | 'bud';
  size: number;
}

export interface Composition {
  stems: StemSpec[];
  fillers: FillerSpec[];
}

export interface FillerSpec {
  baseX: number;
  height: number;
  lean: number;
  kind: FlowerKind | 'bud';
  size: number;
}

function desktopComposition(): Composition {
  const stems: StemSpec[] = [
    {
      id: 's0',
      baseX: -1.75,
      height: 4.4,
      lean: 1,
      topKind: 'rose',
      topSize: 1.15,
      branches: [{ at: 0.55, length: 1.1, lean: 1, kind: 'blossom', size: 0.8 }],
      leaves: 5,
    },
    {
      id: 's1',
      baseX: -1.05,
      height: 3.9,
      lean: 0.8,
      topKind: 'daisy',
      topSize: 1.0,
      branches: [
        { at: 0.5, length: 0.9, lean: 1.2, kind: 'cluster', size: 0.55 },
        { at: 0.78, length: 0.7, lean: -0.6, kind: 'bud', size: 0.6 },
      ],
      leaves: 4,
    },
    {
      id: 's2',
      baseX: -0.4,
      height: 4.7,
      lean: -0.5,
      topKind: 'blossom',
      topSize: 0.95,
      branches: [{ at: 0.6, length: 1.0, lean: -1.1, kind: 'star', size: 0.75 }],
      leaves: 5,
    },
    {
      id: 's3',
      baseX: 0.25,
      height: 5.1,
      lean: -0.9,
      topKind: 'rose',
      topSize: 1.2,
      branches: [
        { at: 0.45, length: 1.2, lean: -1.0, kind: 'daisy', size: 0.9 },
        { at: 0.75, length: 0.8, lean: 0.7, kind: 'cluster', size: 0.5 },
      ],
      leaves: 6,
    },
    {
      id: 's4',
      baseX: 0.85,
      height: 4.2,
      lean: -1,
      topKind: 'daisy',
      topSize: 1.05,
      branches: [{ at: 0.55, length: 1.0, lean: -0.8, kind: 'blossom', size: 0.85 }],
      leaves: 5,
    },
    {
      id: 's5',
      baseX: 1.45,
      height: 3.8,
      lean: -1,
      topKind: 'blossom',
      topSize: 0.9,
      branches: [{ at: 0.65, length: 0.8, lean: -0.5, kind: 'bud', size: 0.65 }],
      leaves: 4,
    },
  ];
  const fillers: FillerSpec[] = [
    { baseX: -2.15, height: 2.9, lean: 1, kind: 'cluster', size: 0.6 },
    { baseX: 2.05, height: 3.1, lean: -1, kind: 'star', size: 0.65 },
    { baseX: -0.75, height: 2.4, lean: 0, kind: 'bud', size: 0.7 },
    { baseX: 1.1, height: 2.6, lean: 0, kind: 'cluster', size: 0.55 },
    { baseX: -1.4, height: 3.3, lean: -0.6, kind: 'blossom', size: 0.75 },
  ];
  return { stems, fillers };
}

function mobileComposition(): Composition {
  const stems: StemSpec[] = [
    {
      id: 'm0',
      baseX: -1.0,
      height: 3.6,
      lean: 1,
      topKind: 'rose',
      topSize: 0.95,
      branches: [{ at: 0.55, length: 0.9, lean: 1, kind: 'blossom', size: 0.7 }],
      leaves: 4,
    },
    {
      id: 'm1',
      baseX: -0.3,
      height: 4.0,
      lean: -0.5,
      topKind: 'blossom',
      topSize: 0.85,
      branches: [{ at: 0.6, length: 0.8, lean: -1, kind: 'star', size: 0.65 }],
      leaves: 4,
    },
    {
      id: 'm2',
      baseX: 0.35,
      height: 4.4,
      lean: -0.9,
      topKind: 'daisy',
      topSize: 0.9,
      branches: [{ at: 0.5, length: 0.9, lean: -0.7, kind: 'cluster', size: 0.5 }],
      leaves: 5,
    },
    {
      id: 'm3',
      baseX: 1.05,
      height: 3.2,
      lean: -1,
      topKind: 'blossom',
      topSize: 0.8,
      branches: [{ at: 0.65, length: 0.6, lean: -0.5, kind: 'bud', size: 0.55 }],
      leaves: 3,
    },
  ];
  const fillers: FillerSpec[] = [
    { baseX: -1.6, height: 2.5, lean: 1, kind: 'cluster', size: 0.55 },
    { baseX: 1.55, height: 2.8, lean: -1, kind: 'star', size: 0.6 },
    { baseX: -0.85, height: 2.0, lean: 0, kind: 'bud', size: 0.6 },
  ];
  return { stems, fillers };
}

export function composition(mobile: boolean): Composition {
  return mobile ? mobileComposition() : desktopComposition();
}

/* ------------------------------------------------------------------ */
/*  Flower recipes                                                    */
/* ------------------------------------------------------------------ */

export interface FlowerRecipe {
  kind: FlowerKind;
  petalCount: number;
  petalLength: number;
  petalWidth: number;
  curl: number;
  reach: number; // how far petals travel from centre when open
  elevation: number; // open tilt from horizontal, radians
  color: ColorRepresentation;
  colorDark: ColorRepresentation;
  centerSize: number;
  sizeMultiplier: number;
}

export const RECIPES: Record<FlowerKind, FlowerRecipe> = {
  rose: {
    kind: 'rose',
    petalCount: 14,
    petalLength: 0.75,
    petalWidth: 0.3,
    curl: 0.35,
    reach: 0.5,
    elevation: 0.5,
    color: '#d84962',
    colorDark: '#9b2c40',
    centerSize: 0.14,
    sizeMultiplier: 1.15,
  },
  daisy: {
    kind: 'daisy',
    petalCount: 18,
    petalLength: 0.62,
    petalWidth: 0.16,
    curl: 0.15,
    reach: 0.42,
    elevation: 0.35,
    color: '#fff1e5',
    colorDark: '#e3d4bd',
    centerSize: 0.22,
    sizeMultiplier: 1.0,
  },
  blossom: {
    kind: 'blossom',
    petalCount: 6,
    petalLength: 0.68,
    petalWidth: 0.34,
    curl: 0.25,
    reach: 0.48,
    elevation: 0.55,
    color: '#b69bea',
    colorDark: '#7a53a8',
    centerSize: 0.12,
    sizeMultiplier: 0.95,
  },
  star: {
    kind: 'star',
    petalCount: 7,
    petalLength: 0.55,
    petalWidth: 0.2,
    curl: 0.1,
    reach: 0.4,
    elevation: 0.3,
    color: '#f6e7c9',
    colorDark: '#e3d4bd',
    centerSize: 0.1,
    sizeMultiplier: 0.85,
  },
  cluster: {
    kind: 'cluster',
    petalCount: 5,
    petalLength: 0.34,
    petalWidth: 0.15,
    curl: 0.2,
    reach: 0.28,
    elevation: 0.4,
    color: '#e9a7c3',
    colorDark: '#c9577b',
    centerSize: 0.08,
    sizeMultiplier: 0.65,
  },
  bud: {
    kind: 'bud',
    petalCount: 0,
    petalLength: 0,
    petalWidth: 0,
    curl: 0,
    reach: 0,
    elevation: 0,
    color: '#3e6b44',
    colorDark: '#2d4a30',
    centerSize: 0,
    sizeMultiplier: 0.7,
  },
};
