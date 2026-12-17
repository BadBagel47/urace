import * as THREE from 'three';
import { getCellWorldCenter } from '../sim/cityMap.ts';
import type {
  CityCell,
  CityMapData,
  SeasonPreset,
  SpeedTrapZone,
} from '../sim/types.ts';
import {
  BUILDING_PALETTE,
  createFoliageCutoutTexture,
  createRoadGrainTexture,
  SEASON_THEMES,
} from './palette.ts';
import { applySeeThroughShader, type SeeThroughUniforms } from './seeThrough.ts';

interface BoxTransform {
  pos: [number, number, number];
  scale: [number, number, number];
  rotY?: number;
  color?: THREE.Color;
}

function addBoxInstance(
  transforms: BoxTransform[],
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rotY = 0,
  color?: THREE.Color,
): void {
  transforms.push({ pos: [x, y, z], scale: [sx, sy, sz], rotY, color });
}

function createInstancedBoxes(
  items: BoxTransform[],
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, items.length);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
    dummy.rotation.set(0, it.rotY ?? 0, 0);
    dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (it.color) {
      mesh.setColorAt(i, it.color);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

export interface BuiltCity {
  group: THREE.Group;
  dispose: () => void;
}

export function buildCityScene(
  map: CityMapData,
  seeThroughUniforms: SeeThroughUniforms,
  season: SeasonPreset,
  speedTraps: SpeedTrapZone[],
): BuiltCity {
  const cityGroup = new THREE.Group();
  const theme = SEASON_THEMES[season];
  const s = map.cellSize;
  const halfCell = s * 0.5;

  const disposables: Array<{ dispose: () => void }> = [];

  const cellLookup = new Map<string, CityCell>();
  for (const c of map.cells) {
    cellLookup.set(`${c.gx},${c.gz}`, c);
  }

  const groundSize = Math.max(map.width, map.depth) * s + 90;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize);
  const groundMat = new THREE.MeshStandardMaterial({
    color: theme.meadowColor,
    roughness: 0.94,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.02;
  groundMesh.receiveShadow = true;
  cityGroup.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  const roadTex = createRoadGrainTexture(season === 'night');
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: theme.roadTint,
    map: roadTex,
    roughness: season === 'autumn' ? 0.55 : season === 'winter' ? 0.68 : 0.85,
    metalness: season === 'autumn' ? 0.14 : 0.05,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: '#f1f2ee',
    roughness: 0.7,
  });
  const kerbRedMat = new THREE.MeshStandardMaterial({
    color: '#d93829',
    roughness: 0.65,
  });
  const kerbWhiteMat = new THREE.MeshStandardMaterial({
    color: '#f4f2ec',
    roughness: 0.65,
  });
  const tireWallMat = new THREE.MeshStandardMaterial({
    color: '#1f2229',
    roughness: 0.9,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: season === 'winter' ? '#cbd4de' : '#b6bcc4',
    roughness: 0.88,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: season === 'winter' ? '#b3bcc7' : '#9c9589',
    roughness: 0.86,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: season === 'winter' ? '#5897ab' : season === 'night' ? '#164559' : '#2a8ca8',
    roughness: season === 'winter' ? 0.28 : 0.16,
    metalness: 0.35,
  });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#3f5368',
    roughness: 0.06,
    metalness: 0.78,
    transparent: true,
    opacity: 0.75,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: '#eef5fc',
    roughness: 0.88,
  });

  const podiumMat = applySeeThroughShader(
    new THREE.MeshStandardMaterial({
      color: '#343944',
      roughness: 0.82,
      metalness: 0.1,
    }),
    seeThroughUniforms,
  );
  const facadeMat = applySeeThroughShader(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.75,
      metalness: 0.06,
    }),
    seeThroughUniforms,
  );
  const windowMat = applySeeThroughShader(
    new THREE.MeshStandardMaterial({
      color: theme.windowColor,
      emissive: theme.windowEmissive,
      emissiveIntensity: theme.windowEmissiveIntensity,
      roughness: 0.22,
      metalness: 0.65,
    }),
    seeThroughUniforms,
  );
  const roofMat = applySeeThroughShader(
    new THREE.MeshStandardMaterial({
      color: theme.snowCaps ? '#dbe5f0' : '#6b727e',
      roughness: 0.86,
    }),
    seeThroughUniforms,
  );

  const foliageTex = createFoliageCutoutTexture(theme.foliagePalette);
  const canopyMat = applySeeThroughShader(
    new THREE.MeshStandardMaterial({
      map: foliageTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82,
    }),
    seeThroughUniforms,
  );
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#6b4d37',
    roughness: 0.92,
  });
  const benchMat = new THREE.MeshStandardMaterial({
    color: '#9c6b43',
    roughness: 0.82,
  });
  const lampPostMat = new THREE.MeshStandardMaterial({
    color: '#2b303a',
    roughness: 0.55,
    metalness: 0.5,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff1c9',
    emissive: '#ffd275',
    emissiveIntensity: theme.lampEmissiveIntensity,
    roughness: 0.3,
  });
  const trapLensMat = new THREE.MeshStandardMaterial({
    color: '#f7c438',
    emissive: '#f59e0b',
    emissiveIntensity: 1.8,
  });

  disposables.push(
    roadTex,
    asphaltMat,
    whiteLineMat,
    kerbRedMat,
    kerbWhiteMat,
    tireWallMat,
    sidewalkMat,
    plazaMat,
    waterMat,
    puddleMat,
    snowCapMat,
    podiumMat,
    facadeMat,
    windowMat,
    roofMat,
    foliageTex,
    canopyMat,
    trunkMat,
    benchMat,
    lampPostMat,
    lampBulbMat,
    trapLensMat,
  );

  const roads: BoxTransform[] = [];
  const lines: BoxTransform[] = [];
  const kerbReds: BoxTransform[] = [];
  const kerbWhites: BoxTransform[] = [];
  const sidewalks: BoxTransform[] = [];
  const plazas: BoxTransform[] = [];
  const waters: BoxTransform[] = [];
  const puddles: BoxTransform[] = [];
  const snowCaps: BoxTransform[] = [];
  const podiums: BoxTransform[] = [];
  const facades: BoxTransform[] = [];
  const windows: BoxTransform[] = [];
  const roofs: BoxTransform[] = [];
  const trunks: BoxTransform[] = [];
  const benches: BoxTransform[] = [];
  const lampPosts: BoxTransform[] = [];
  const lampBulbs: BoxTransform[] = [];
  const trapLenses: BoxTransform[] = [];
  const tirePositions: Array<[number, number, number]> = [];
  const treePositions: Array<{ x: number; z: number; scale: number; rot: number }> = [];

  for (const cell of map.cells) {
    const { x, z } = getCellWorldCenter(map, cell.gx, cell.gz);

    if (cell.type === 'water') {
      addBoxInstance(waters, x, -0.04, z, s + 0.04, 0.14, s + 0.04);
      const southNeighbor = cellLookup.get(`${cell.gx},${cell.gz + 1}`);
      if (southNeighbor && southNeighbor.type !== 'water') {
        addBoxInstance(sidewalks, x, 0.14, z + halfCell - 0.35, s, 0.32, 0.7);
        for (let i = -1; i <= 1; i += 2) {
          addBoxInstance(kerbReds, x + i * 2.2 - 0.9, 0.38, z + halfCell - 0.3, 1.5, 0.16, 0.2);
          addBoxInstance(kerbWhites, x + i * 2.2 + 0.9, 0.38, z + halfCell - 0.3, 1.5, 0.16, 0.2);
        }
      }
      continue;
    }

    if (cell.type === 'plaza') {
      addBoxInstance(plazas, x, 0.02, z, s + 0.02, 0.08, s + 0.02);
      addBoxInstance(lampPosts, x - 3.6, 1.8, z - 3.6, 0.18, 3.6, 0.18);
      addBoxInstance(lampBulbs, x - 3.6, 3.65, z - 3.6, 0.42, 0.26, 0.42);
      continue;
    }

    if (cell.type === 'park') {
      addBoxInstance(sidewalks, x, 0.08, z, s - 0.25, 0.2, s - 0.25);
      addBoxInstance(
        facades,
        x,
        0.19,
        z,
        s - 1.3,
        0.04,
        s - 1.3,
        0,
        new THREE.Color(theme.parkLawnColor),
      );
      const seed = (cell.gx * 31 + cell.gz * 17) % 5;
      treePositions.push({
        x: x - 2.1 + (seed % 2) * 0.6,
        z: z - 2.0,
        scale: 1.05 + (seed % 3) * 0.14,
        rot: seed * 0.8,
      });
      treePositions.push({
        x: x + 2.2,
        z: z + 2.1 - (seed % 2) * 0.5,
        scale: 0.95 + ((seed + 1) % 3) * 0.15,
        rot: seed * 1.4,
      });
      addBoxInstance(benches, x - 0.3, 0.42, z + 2.5, 1.8, 0.35, 0.65);
      continue;
    }

    if (cell.type === 'building') {
      addBoxInstance(sidewalks, x, 0.1, z, s - 0.1, 0.24, s - 0.1);

      const stories = cell.stories ?? 2;
      const footprint = s - 2.35;
      const podiumH = 2.0;
      const upperH = stories * 2.9;
      const totalH = podiumH + upperH;
      const colorHex =
        BUILDING_PALETTE[(cell.paletteIndex ?? 0) % BUILDING_PALETTE.length];
      const baseColor = new THREE.Color(colorHex);

      addBoxInstance(
        podiums,
        x,
        0.22 + podiumH * 0.5,
        z,
        footprint + 0.15,
        podiumH,
        footprint + 0.15,
      );
      addBoxInstance(
        facades,
        x,
        0.22 + podiumH + upperH * 0.5,
        z,
        footprint,
        upperH,
        footprint,
        0,
        baseColor,
      );

      for (let st = 0; st < stories; st++) {
        const wy = 0.22 + podiumH + st * 2.9 + 1.45;
        addBoxInstance(windows, x, wy, z, footprint + 0.12, 1.25, footprint - 1.2);
        addBoxInstance(windows, x, wy, z, footprint - 1.2, 1.25, footprint + 0.12);
      }

      const roofY = 0.22 + totalH;
      addBoxInstance(roofs, x, roofY + 0.18, z, footprint + 0.2, 0.36, footprint + 0.2);

      if (theme.snowCaps) {
        addBoxInstance(snowCaps, x, roofY + 0.4, z, footprint - 0.2, 0.12, footprint - 0.2);
      }

      const variant = cell.rooftopVariant ?? 0;
      if (variant === 0) {
        addBoxInstance(roofs, x - 1.4, roofY + 0.8, z + 1.1, 2.2, 0.9, 2.0);
      } else if (variant === 1) {
        addBoxInstance(podiums, x + 0.8, roofY + 0.9, z - 0.8, 3.0, 1.1, 2.6);
      } else {
        addBoxInstance(roofs, x, roofY + 0.65, z, 3.8, 0.6, 3.8);
      }
      continue;
    }

    // Road tiles
    addBoxInstance(roads, x, 0.0, z, s + 0.04, 0.06, s + 0.04);

    if (theme.puddles && (cell.gx + cell.gz) % 3 === 0) {
      addBoxInstance(puddles, x + 1.2, 0.038, z - 0.8, 2.8, 0.014, 2.1, 0.25);
    }

    if (cell.type === 'road-straight') {
      const isEW = cell.orientation === 90 || cell.orientation === 270;
      if (isEW) {
        addBoxInstance(lines, x - 2.3, 0.035, z, 2.4, 0.015, 0.24);
        addBoxInstance(lines, x + 2.3, 0.035, z, 2.4, 0.015, 0.24);
      } else {
        addBoxInstance(lines, x, 0.035, z - 2.3, 0.24, 0.015, 2.4);
        addBoxInstance(lines, x, 0.035, z + 2.3, 0.24, 0.015, 2.4);
      }
    } else if (cell.type === 'road-finish') {
      const squares = 8;
      const step = (s - 1.4) / squares;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < squares; col++) {
          const isWhite = (row + col) % 2 === 0;
          const pz = z - (s - 1.4) * 0.5 + (col + 0.5) * step;
          const px = x + (row === 0 ? -0.55 : 0.55);
          if (isWhite) {
            addBoxInstance(lines, px, 0.036, pz, 1.0, 0.018, step);
          } else {
            addBoxInstance(podiums, px, 0.035, pz, 1.0, 0.016, step);
          }
        }
      }
      for (let k = -2; k <= 2; k++) {
        const target = Math.abs(k) % 2 === 0 ? kerbReds : kerbWhites;
        addBoxInstance(target, x + k * 1.8, 0.07, z - halfCell + 0.22, 1.7, 0.12, 0.44);
        addBoxInstance(target, x + k * 1.8, 0.07, z + halfCell - 0.22, 1.7, 0.12, 0.44);
      }
    } else if (cell.type === 'road-cross' || cell.type === 'road-t') {
      for (let b = -3; b <= 3; b += 2) {
        addBoxInstance(lines, x + b * 0.95, 0.035, z - halfCell + 0.85, 0.5, 0.015, 1.2);
        addBoxInstance(lines, x + b * 0.95, 0.035, z + halfCell - 0.85, 0.5, 0.015, 1.2);
      }
      addBoxInstance(lampPosts, x - halfCell + 0.5, 2.0, z - halfCell + 0.5, 0.18, 4.0, 0.18);
      addBoxInstance(lampBulbs, x - halfCell + 0.5, 4.05, z - halfCell + 0.5, 0.42, 0.25, 0.42);
    } else if (cell.type === 'road-corner' && cell.kerb) {
      const northOpen = cell.orientation === 180 || cell.orientation === 270;
      const southOpen = cell.orientation === 0 || cell.orientation === 90;
      const eastOpen = cell.orientation === 0 || cell.orientation === 270;
      const westOpen = cell.orientation === 90 || cell.orientation === 180;

      if (!northOpen) {
        for (let k = -2; k <= 2; k++) {
          const target = Math.abs(k) % 2 === 0 ? kerbReds : kerbWhites;
          addBoxInstance(target, x + k * 1.85, 0.09, z - halfCell + 0.25, 1.75, 0.16, 0.5);
        }
        tirePositions.push([x - 2.4, 0.36, z - halfCell + 0.72]);
        tirePositions.push([x, 0.36, z - halfCell + 0.72]);
        tirePositions.push([x + 2.4, 0.36, z - halfCell + 0.72]);
      }
      if (!southOpen) {
        for (let k = -2; k <= 2; k++) {
          const target = Math.abs(k) % 2 === 0 ? kerbReds : kerbWhites;
          addBoxInstance(target, x + k * 1.85, 0.09, z + halfCell - 0.25, 1.75, 0.16, 0.5);
        }
        tirePositions.push([x - 2.4, 0.36, z + halfCell - 0.72]);
        tirePositions.push([x, 0.36, z + halfCell - 0.72]);
        tirePositions.push([x + 2.4, 0.36, z + halfCell - 0.72]);
      }
      if (!westOpen) {
        for (let k = -2; k <= 2; k++) {
          const target = Math.abs(k) % 2 === 0 ? kerbReds : kerbWhites;
          addBoxInstance(target, x - halfCell + 0.25, 0.09, z + k * 1.85, 0.5, 0.16, 1.75);
        }
        tirePositions.push([x - halfCell + 0.72, 0.36, z - 2.2]);
        tirePositions.push([x - halfCell + 0.72, 0.36, z + 2.2]);
      }
      if (!eastOpen) {
        for (let k = -2; k <= 2; k++) {
          const target = Math.abs(k) % 2 === 0 ? kerbReds : kerbWhites;
          addBoxInstance(target, x + halfCell - 0.25, 0.09, z + k * 1.85, 0.5, 0.16, 1.75);
        }
        tirePositions.push([x + halfCell - 0.72, 0.36, z - 2.2]);
        tirePositions.push([x + halfCell - 0.72, 0.36, z + 2.2]);
      }
    }
  }

  // Speed trap roadside poles & amber radar boxes
  for (const trap of speedTraps) {
    const sideX = Math.cos(trap.yaw) * 4.55;
    const sideZ = -Math.sin(trap.yaw) * 4.55;
    addBoxInstance(lampPosts, trap.x + sideX, 1.6, trap.z + sideZ, 0.22, 3.2, 0.22);
    addBoxInstance(kerbReds, trap.x + sideX, 2.3, trap.z + sideZ, 0.32, 0.5, 0.32);
    addBoxInstance(trapLenses, trap.x + sideX, 3.1, trap.z + sideZ, 0.45, 0.45, 0.45, trap.yaw);
  }

  for (const t of treePositions) {
    addBoxInstance(
      trunks,
      t.x,
      1.15 * t.scale,
      t.z,
      0.42 * t.scale,
      2.2 * t.scale,
      0.42 * t.scale,
      t.rot,
    );
  }

  const addInstanced = (
    items: BoxTransform[],
    mat: THREE.Material,
    cast = true,
    receive = true,
  ) => {
    const mesh = createInstancedBoxes(items, mat, cast, receive);
    if (mesh) {
      cityGroup.add(mesh);
      disposables.push(mesh.geometry);
    }
  };

  addInstanced(roads, asphaltMat, false, true);
  addInstanced(lines, whiteLineMat, false, true);
  addInstanced(puddles, puddleMat, false, true);
  addInstanced(kerbReds, kerbRedMat, false, true);
  addInstanced(kerbWhites, kerbWhiteMat, false, true);
  addInstanced(sidewalks, sidewalkMat, false, true);
  addInstanced(plazas, plazaMat, false, true);
  addInstanced(waters, waterMat, false, true);
  addInstanced(podiums, podiumMat, true, true);
  addInstanced(facades, facadeMat, true, true);
  addInstanced(windows, windowMat, false, false);
  addInstanced(roofs, roofMat, true, true);
  addInstanced(snowCaps, snowCapMat, false, true);
  addInstanced(trunks, trunkMat, true, true);
  addInstanced(benches, benchMat, true, true);
  addInstanced(lampPosts, lampPostMat, true, false);
  addInstanced(lampBulbs, lampBulbMat, false, false);
  addInstanced(trapLenses, trapLensMat, false, false);

  if (tirePositions.length > 0) {
    const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.52, 12);
    const tireMesh = new THREE.InstancedMesh(tireGeo, tireWallMat, tirePositions.length);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tirePositions.length; i++) {
      const [tx, ty, tz] = tirePositions[i];
      dummy.position.set(tx, ty, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tireMesh.setMatrixAt(i, dummy.matrix);
    }
    tireMesh.instanceMatrix.needsUpdate = true;
    cityGroup.add(tireMesh);
    disposables.push(tireGeo);
  }

  if (treePositions.length > 0) {
    const cardGeo = new THREE.PlaneGeometry(3.3, 3.3);
    const cardsPerTree = 3;
    const canopyMesh = new THREE.InstancedMesh(
      cardGeo,
      canopyMat,
      treePositions.length * cardsPerTree,
    );
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = false;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const t of treePositions) {
      for (let c = 0; c < cardsPerTree; c++) {
        dummy.position.set(t.x, 2.75 * t.scale, t.z);
        dummy.rotation.set(c === 2 ? -0.32 : 0.14, t.rot + (c * Math.PI) / 3, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        canopyMesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    canopyMesh.instanceMatrix.needsUpdate = true;
    cityGroup.add(canopyMesh);
    disposables.push(cardGeo);
  }

  return {
    group: cityGroup,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
