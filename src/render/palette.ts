import * as THREE from 'three';
import type { PaintScheme } from '../sim/types.ts';

export const PAINT_SCHEMES: PaintScheme[] = [
  {
    id: 'crimson',
    name: 'Crimson Coupe',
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

export const BUILDING_PALETTE = [
  '#c95d47', // terracotta brick
  '#d49b4b', // warm ochre
  '#4d7c8a', // nordic slate blue
  '#7c8d7a', // sage plaster
  '#b89f86', // sandstone
  '#636e7d', // steel grey
] as const;

export function createPixPalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const swatches = [
      '#242830',
      '#39404d',
      '#b8bec7',
      '#dcd9d0',
      '#d93829',
      '#f2a922',
      '#1b8a8f',
      '#2659c9',
      '#c95d47',
      '#d49b4b',
      '#4d7c8a',
      '#7c8d7a',
      '#b89f86',
      '#5f8743',
      '#2a8ca8',
      '#ffe5a3',
    ];
    const cell = 32;
    swatches.forEach((hex, idx) => {
      const gx = idx % 4;
      const gy = Math.floor(idx / 4);
      ctx.fillStyle = hex;
      ctx.fillRect(gx * cell, gy * cell, cell, cell);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadGrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#282d36';
    ctx.fillRect(0, 0, 128, 128);
    // Deterministic subtle aggregate speckle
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

    // Crisp outer leaf tufts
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
