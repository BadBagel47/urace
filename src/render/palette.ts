import * as THREE from 'three';
import type { PaintScheme, SeasonPreset } from '../sim/types.ts';

export const PAINT_SCHEMES: PaintScheme[] = [
  {
    id: 'crimson',
    name: 'Crimson',
    primary: '#d93829',
    secondary: '#f2f0e8',
    bumpers: '#20242c',
    rims: '#d8dde6',
    finish: 'gloss',
  },
  {
    id: 'solar',
    name: 'Solar Yellow',
    primary: '#f2a922',
    secondary: '#1d222b',
    bumpers: '#1f232b',
    rims: '#f0ece1',
    finish: 'gloss',
  },
  {
    id: 'nordic-teal',
    name: 'Nordic Teal',
    primary: '#1b8a8f',
    secondary: '#f4efe6',
    bumpers: '#262b33',
    rims: '#d3d8e0',
    finish: 'satin',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Rally',
    primary: '#2659c9',
    secondary: '#f7c438',
    bumpers: '#1d222b',
    rims: '#f2efe6',
    finish: 'gloss',
  },
  {
    id: 'carbon',
    name: 'Carbon Matte',
    primary: '#2c313a',
    secondary: '#e04f33',
    bumpers: '#16191f',
    rims: '#c7a24b',
    finish: 'matte',
  },
  {
    id: 'chalk',
    name: 'Chalk Satin',
    primary: '#e8e5dc',
    secondary: '#cf3c2e',
    bumpers: '#252932',
    rims: '#2a2e36',
    finish: 'satin',
  },
];

export const PAINT_SCHEME_BY_ID = new Map<string, PaintScheme>(
  PAINT_SCHEMES.map((p) => [p.id, p]),
);

export const BUILDING_PALETTE = [
  '#c95d47',
  '#d49b4b',
  '#4d7c8a',
  '#7c8d7a',
  '#b89f86',
  '#636e7d',
] as const;

export interface SeasonTheme {
  id: SeasonPreset;
  label: string;
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  meadowColor: string;
  parkLawnColor: string;
  roadTint: string;
  foliagePalette: [string, string, string];
  windowColor: string;
  windowEmissive: string;
  windowEmissiveIntensity: number;
  lampEmissiveIntensity: number;
  snowCaps: boolean;
  puddles: boolean;
}

export const SEASON_THEMES: Record<SeasonPreset, SeasonTheme> = {
  summer: {
    id: 'summer',
    label: 'Summer',
    skyColor: '#b6cae0',
    fogColor: '#b6cae0',
    fogNear: 48,
    fogFar: 120,
    sunColor: '#fff8eb',
    sunIntensity: 3.0,
    hemiSky: '#d6e6f7',
    hemiGround: '#6c7c58',
    hemiIntensity: 1.8,
    meadowColor: '#5c8343',
    parkLawnColor: '#5a9140',
    roadTint: '#ffffff',
    foliagePalette: ['#2e662b', '#448c38', '#68b24c'],
    windowColor: '#27384d',
    windowEmissive: '#3e536e',
    windowEmissiveIntensity: 0.25,
    lampEmissiveIntensity: 1.2,
    snowCaps: false,
    puddles: false,
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    skyColor: '#c9b7a6',
    fogColor: '#c9b7a6',
    fogNear: 42,
    fogFar: 108,
    sunColor: '#ffd9b0',
    sunIntensity: 2.35,
    hemiSky: '#e8d7c5',
    hemiGround: '#7a5d42',
    hemiIntensity: 1.6,
    meadowColor: '#7b7341',
    parkLawnColor: '#8d7a3c',
    roadTint: '#ced3db',
    foliagePalette: ['#a63a24', '#d47426', '#ebb038'],
    windowColor: '#2b3644',
    windowEmissive: '#ffbe6b',
    windowEmissiveIntensity: 0.75,
    lampEmissiveIntensity: 2.4,
    snowCaps: false,
    puddles: true,
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    skyColor: '#d9e5f0',
    fogColor: '#d9e5f0',
    fogNear: 44,
    fogFar: 110,
    sunColor: '#f5f9ff',
    sunIntensity: 2.55,
    hemiSky: '#e8f2fc',
    hemiGround: '#9aa8b8',
    hemiIntensity: 2.0,
    meadowColor: '#dce6ef',
    parkLawnColor: '#e4edf5',
    roadTint: '#d6dfe8',
    foliagePalette: ['#3d5c52', '#70908a', '#dce8f0'],
    windowColor: '#2a384a',
    windowEmissive: '#ffd584',
    windowEmissiveIntensity: 0.9,
    lampEmissiveIntensity: 2.2,
    snowCaps: true,
    puddles: false,
  },
  night: {
    id: 'night',
    label: 'Night',
    skyColor: '#131b2b',
    fogColor: '#131b2b',
    fogNear: 38,
    fogFar: 102,
    sunColor: '#7e9ed4',
    sunIntensity: 1.05,
    hemiSky: '#2e4166',
    hemiGround: '#1a202c',
    hemiIntensity: 0.95,
    meadowColor: '#213328',
    parkLawnColor: '#243d2b',
    roadTint: '#adb8c7',
    foliagePalette: ['#173021', '#22472f', '#316140'],
    windowColor: '#1e2736',
    windowEmissive: '#ffd27a',
    windowEmissiveIntensity: 2.1,
    lampEmissiveIntensity: 3.6,
    snowCaps: false,
    puddles: false,
  },
};

export function createRoadGrainTexture(dark = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = dark ? '#21262e' : '#282d36';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rand() * 128);
      const y = Math.floor(rand() * 128);
      const shade = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createFoliageCutoutTexture(
  palette: [string, string, string] = ['#2e662b', '#448c38', '#68b24c'],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);

    const blobs: Array<[number, number, number, number]> = [
      [64, 62, 34, 0],
      [42, 70, 24, 0],
      [86, 68, 25, 0],
      [52, 40, 24, 1],
      [78, 42, 23, 1],
      [34, 52, 18, 1],
      [94, 54, 18, 1],
      [64, 84, 22, 0],
      [46, 56, 17, 2],
      [76, 52, 17, 2],
      [62, 34, 16, 2],
      [64, 58, 18, 2],
    ];

    for (const [cx, cy, r, tone] of blobs) {
      ctx.fillStyle = palette[tone];
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    let seed = 4201;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const dist = 26 + rand() * 20;
      const cx = 64 + Math.cos(angle) * dist;
      const cy = 62 + Math.sin(angle) * dist * 0.9;
      ctx.fillStyle = palette[i % 3];
      ctx.beginPath();
      ctx.arc(cx, cy, 8 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(8, 10, 14, 0.65)');
    grad.addColorStop(0.65, 'rgba(8, 10, 14, 0.25)');
    grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
