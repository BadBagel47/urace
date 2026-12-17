import type {
  CellOrientation,
  CellType,
  CityCell,
  CityMapData,
  ColliderBox,
  RaceCheckpoint,
  RoadNode,
  SpeedTrapZone,
} from './types.ts';

const VALID_CELL_TYPES = new Set<CellType>([
  'road-straight',
  'road-corner',
  'road-t',
  'road-cross',
  'road-finish',
  'building',
  'park',
  'water',
  'plaza',
]);

const VALID_ORIENTATIONS = new Set<CellOrientation>([0, 90, 180, 270]);

export function isRoadCell(type: CellType): boolean {
  return (
    type === 'road-straight' ||
    type === 'road-corner' ||
    type === 'road-t' ||
    type === 'road-cross' ||
    type === 'road-finish'
  );
}

export function isDrivableCell(type: CellType): boolean {
  return isRoadCell(type) || type === 'plaza';
}

export function getCellWorldCenter(
  map: Pick<CityMapData, 'width' | 'depth' | 'cellSize'>,
  gx: number,
  gz: number,
): { x: number; z: number } {
  return {
    x: (gx - map.width * 0.5 + 0.5) * map.cellSize,
    z: (gz - map.depth * 0.5 + 0.5) * map.cellSize,
  };
}

function makeCell(
  gx: number,
  gz: number,
  type: CellType,
  orientation: CellOrientation = 0,
  extra: Partial<CityCell> = {},
): CityCell {
  return { gx, gz, type, orientation, ...extra };
}

function hashCell(gx: number, gz: number): number {
  return Math.abs((gx * 73856093) ^ (gz * 19349663));
}

function createHarborGridCells(): CityCell[] {
  const cells: CityCell[] = [];
  const storiesOverride = new Map<string, number>([
    ['2,2', 3],
    ['3,2', 2],
    ['2,3', 3],
    ['3,3', 4],
    ['7,2', 2],
    ['2,5', 3],
    ['3,5', 4],
    ['2,6', 5],
    ['3,6', 4],
    ['2,7', 3],
    ['3,7', 5],
    ['5,5', 2],
    ['7,5', 3],
    ['5,6', 4],
    ['6,6', 2],
    ['7,6', 4],
    ['5,7', 3],
    ['6,7', 4],
    ['7,7', 5],
  ]);

  const paletteOverride = new Map<string, number>([
    ['3,3', 0],
    ['2,6', 1],
    ['3,7', 2],
    ['6,7', 3],
    ['7,7', 4],
    ['5,6', 5],
    ['7,2', 2],
  ]);

  for (let gz = 0; gz < 10; gz++) {
    for (let gx = 0; gx < 10; gx++) {
      const key = `${gx},${gz}`;

      if (gz === 0) {
        cells.push(makeCell(gx, gz, 'water', 0));
        continue;
      }

      if (gx === 0 || gx === 9) {
        const isPark =
          gz === 1 ||
          gz === 4 ||
          gz === 8 ||
          gz === 9 ||
          (gx === 9 && gz === 7);
        if (isPark) {
          cells.push(makeCell(gx, gz, 'park', 0));
        } else {
          const h = hashCell(gx, gz);
          cells.push(
            makeCell(gx, gz, 'building', 0, {
              stories: 1 + (h % 3),
              paletteIndex: h % 6,
              rooftopVariant: h % 3,
            }),
          );
        }
        continue;
      }

      if (gz === 9) {
        const isBuilding = gx === 2 || gx === 3 || gx === 7;
        if (isBuilding) {
          const h = hashCell(gx, gz);
          cells.push(
            makeCell(gx, gz, 'building', 0, {
              stories: 2,
              paletteIndex: h % 6,
              rooftopVariant: h % 3,
            }),
          );
        } else {
          cells.push(makeCell(gx, gz, 'park', 0));
        }
        continue;
      }

      if (gx === 1 && gz === 1) {
        cells.push(makeCell(gx, gz, 'road-corner', 0, { kerb: true }));
        continue;
      }
      if (gx === 8 && gz === 1) {
        cells.push(makeCell(gx, gz, 'road-corner', 90, { kerb: true }));
        continue;
      }
      if (gx === 8 && gz === 8) {
        cells.push(makeCell(gx, gz, 'road-corner', 180, { kerb: true }));
        continue;
      }
      if (gx === 1 && gz === 8) {
        cells.push(makeCell(gx, gz, 'road-corner', 270, { kerb: true }));
        continue;
      }

      if (gx === 4 && gz === 4) {
        cells.push(makeCell(gx, gz, 'road-cross', 0));
        continue;
      }

      if (gx === 4 && gz === 1) {
        cells.push(makeCell(gx, gz, 'road-t', 0));
        continue;
      }
      if (gx === 8 && gz === 4) {
        cells.push(makeCell(gx, gz, 'road-t', 90));
        continue;
      }
      if (gx === 4 && gz === 8) {
        cells.push(makeCell(gx, gz, 'road-t', 180));
        continue;
      }
      if (gx === 1 && gz === 4) {
        cells.push(makeCell(gx, gz, 'road-t', 270));
        continue;
      }

      if (gx === 5 && gz === 8) {
        cells.push(makeCell(gx, gz, 'road-finish', 90));
        continue;
      }

      if (gz === 1 || gz === 4 || gz === 8) {
        cells.push(makeCell(gx, gz, 'road-straight', 90));
        continue;
      }

      if (gx === 1 || gx === 4 || gx === 8) {
        cells.push(makeCell(gx, gz, 'road-straight', 0));
        continue;
      }

      if ((gx === 5 || gx === 6) && gz === 3) {
        cells.push(makeCell(gx, gz, 'plaza', 0));
        continue;
      }
      if ((gx === 5 || gx === 6) && gz === 2) {
        cells.push(makeCell(gx, gz, 'park', 0));
        continue;
      }
      if (gx === 7 && gz === 3) {
        cells.push(makeCell(gx, gz, 'park', 0));
        continue;
      }

      if (gx === 6 && gz === 5) {
        cells.push(makeCell(gx, gz, 'plaza', 0));
        continue;
      }

      const h = hashCell(gx, gz);
      cells.push(
        makeCell(gx, gz, 'building', ((h % 4) * 90) as CellOrientation, {
          stories: storiesOverride.get(key) ?? 2 + (h % 3),
          paletteIndex: paletteOverride.get(key) ?? h % 6,
          rooftopVariant: h % 3,
        }),
      );
    }
  }

  return cells;
}

const CELL_SIZE = 10;
const GRID_DIM = 10;
const SPAWN_POS = getCellWorldCenter(
  { width: GRID_DIM, depth: GRID_DIM, cellSize: CELL_SIZE },
  5,
  8,
);

export const HARBOR_GRID_MAP: CityMapData = {
  id: 'harbor-district',
  name: 'Harbor District',
  width: GRID_DIM,
  depth: GRID_DIM,
  cellSize: CELL_SIZE,
  spawn: {
    x: SPAWN_POS.x,
    y: 0.95,
    z: SPAWN_POS.z,
    yaw: Math.PI / 2,
  },
  cells: createHarborGridCells(),
};

export function buildCityColliders(map: CityMapData): ColliderBox[] {
  const colliders: ColliderBox[] = [];
  const halfCell = map.cellSize * 0.5;
  const blockInset = 0;
  const blockHalf = halfCell - blockInset;

  for (const cell of map.cells) {
    if (isDrivableCell(cell.type)) continue;

    const { x, z } = getCellWorldCenter(map, cell.gx, cell.gz);
    const height =
      cell.type === 'building'
        ? Math.max(4, (cell.stories ?? 2) * 3.2)
        : cell.type === 'park'
          ? 2.2
          : 2.0;

    colliders.push({
      id: `cell-${cell.gx}-${cell.gz}`,
      cx: x,
      cy: height * 0.5,
      cz: z,
      hx: blockHalf,
      hy: height * 0.5,
      hz: blockHalf,
    });
  }

  const worldHalfW = map.width * map.cellSize * 0.5;
  const worldHalfD = map.depth * map.cellSize * 0.5;
  const wallThick = 1.0;
  const wallHeight = 3.0;

  colliders.push(
    {
      id: 'bounds-north',
      cx: 0,
      cy: wallHeight * 0.5,
      cz: -worldHalfD - wallThick,
      hx: worldHalfW + wallThick * 2,
      hy: wallHeight * 0.5,
      hz: wallThick,
    },
    {
      id: 'bounds-south',
      cx: 0,
      cy: wallHeight * 0.5,
      cz: worldHalfD + wallThick,
      hx: worldHalfW + wallThick * 2,
      hy: wallHeight * 0.5,
      hz: wallThick,
    },
    {
      id: 'bounds-west',
      cx: -worldHalfW - wallThick,
      cy: wallHeight * 0.5,
      cz: 0,
      hx: wallThick,
      hy: wallHeight * 0.5,
      hz: worldHalfD + wallThick * 2,
    },
    {
      id: 'bounds-east',
      cx: worldHalfW + wallThick,
      cy: wallHeight * 0.5,
      cz: 0,
      hx: wallThick,
      hy: wallHeight * 0.5,
      hz: worldHalfD + wallThick * 2,
    },
  );

  return colliders;
}

export function generateRoadGraph(map: CityMapData): RoadNode[] {
  const drivableLookup = new Map<string, CityCell>();
  for (const cell of map.cells) {
    if (isDrivableCell(cell.type)) {
      drivableLookup.set(`${cell.gx},${cell.gz}`, cell);
    }
  }

  const dirs: Array<[number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  const nodes: RoadNode[] = [];
  for (const cell of drivableLookup.values()) {
    const { x, z } = getCellWorldCenter(map, cell.gx, cell.gz);
    const neighbors: Array<{ gx: number; gz: number }> = [];
    for (const [dx, dz] of dirs) {
      const nKey = `${cell.gx + dx},${cell.gz + dz}`;
      if (drivableLookup.has(nKey)) {
        neighbors.push({ gx: cell.gx + dx, gz: cell.gz + dz });
      }
    }
    nodes.push({ gx: cell.gx, gz: cell.gz, x, z, neighbors });
  }

  return nodes;
}

/**
 * Traces the outer drivable perimeter loop using a counter-clockwise right-wall
 * follower starting from the finish cell (or first road cell).
 */
export function extractAiCircuitPath(
  map: CityMapData,
): Array<{ x: number; z: number; yaw: number; gx: number; gz: number }> {
  const roadSet = new Map<string, CityCell>();
  for (const cell of map.cells) {
    if (isRoadCell(cell.type)) {
      roadSet.set(`${cell.gx},${cell.gz}`, cell);
    }
  }
  if (roadSet.size < 3) {
    for (const cell of map.cells) {
      if (isDrivableCell(cell.type)) {
        roadSet.set(`${cell.gx},${cell.gz}`, cell);
      }
    }
  }

  const allRoads = Array.from(roadSet.values());
  if (allRoads.length === 0) return [];

  const startCell =
    allRoads.find((c) => c.type === 'road-finish') ?? allRoads[0];

  // Directions in order: 0 = East(+x), 1 = North(-z), 2 = West(-x), 3 = South(+z)
  const dirVecs: Array<[number, number]> = [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];

  // Pick initial heading aligned with startCell orientation when possible
  let dirIdx = startCell.orientation === 0 || startCell.orientation === 180 ? 1 : 0;
  const startNextKey = `${startCell.gx + dirVecs[dirIdx][0]},${startCell.gz + dirVecs[dirIdx][1]}`;
  if (!roadSet.has(startNextKey)) {
    const foundIdx = dirVecs.findIndex(([dx, dz]) =>
      roadSet.has(`${startCell.gx + dx},${startCell.gz + dz}`),
    );
    if (foundIdx >= 0) dirIdx = foundIdx;
  }

  const loop: CityCell[] = [startCell];
  let curr = startCell;
  const maxSteps = Math.max(24, allRoads.length * 2);

  for (let step = 0; step < maxSteps; step++) {
    // Counter-clockwise right-hand wall follower: try right, straight, left, back
    const candidates = [
      (dirIdx + 3) % 4,
      dirIdx,
      (dirIdx + 1) % 4,
      (dirIdx + 2) % 4,
    ];
    let moved = false;
    for (const nextDir of candidates) {
      const [dx, dz] = dirVecs[nextDir];
      const next = roadSet.get(`${curr.gx + dx},${curr.gz + dz}`);
      if (next) {
        if (next.gx === startCell.gx && next.gz === startCell.gz && loop.length >= 4) {
          return loop.map((cell, i) => {
            const nxt = loop[(i + 1) % loop.length];
            const cPos = getCellWorldCenter(map, cell.gx, cell.gz);
            const nPos = getCellWorldCenter(map, nxt.gx, nxt.gz);
            return {
              gx: cell.gx,
              gz: cell.gz,
              x: cPos.x,
              z: cPos.z,
              yaw: Math.atan2(nPos.x - cPos.x, nPos.z - cPos.z),
            };
          });
        }
        loop.push(next);
        curr = next;
        dirIdx = nextDir;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }

  // Deduplicated fallback loop ordered angularly around centroid
  const seen = new Set<string>();
  const unique = allRoads.filter((c) => {
    const k = `${c.gx},${c.gz}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return unique.map((cell, i) => {
    const nxt = unique[(i + 1) % unique.length];
    const cPos = getCellWorldCenter(map, cell.gx, cell.gz);
    const nPos = getCellWorldCenter(map, nxt.gx, nxt.gz);
    return {
      gx: cell.gx,
      gz: cell.gz,
      x: cPos.x,
      z: cPos.z,
      yaw: Math.atan2(nPos.x - cPos.x, nPos.z - cPos.z),
    };
  });
}

export function extractCircuitCheckpoints(map: CityMapData): RaceCheckpoint[] {
  const path = extractAiCircuitPath(map);
  if (path.length === 0) return [];

  // Keep corner turns & every 3rd step, always ending on index 0 (finish line) as final gate
  const chosenIndices: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1];
    const curr = path[i];
    const next = path[(i + 1) % path.length];
    const isCorner =
      curr.gx - prev.gx !== next.gx - curr.gx ||
      curr.gz - prev.gz !== next.gz - curr.gz;
    const lastIdx = chosenIndices[chosenIndices.length - 1] ?? 0;
    if ((isCorner && i - lastIdx >= 2) || i - lastIdx >= 4) {
      chosenIndices.push(i);
    }
  }
  chosenIndices.push(0);

  return chosenIndices.map((pathIdx, cpIdx) => {
    const pt = path[pathIdx];
    return {
      index: cpIdx,
      x: pt.x,
      z: pt.z,
      radius: map.cellSize * 0.56,
      yaw: pt.yaw,
    };
  });
}

export function extractSpeedTraps(map: CityMapData): SpeedTrapZone[] {
  const traps: SpeedTrapZone[] = [];
  for (const cell of map.cells) {
    if (cell.type !== 'road-straight') continue;
    const { x, z } = getCellWorldCenter(map, cell.gx, cell.gz);
    const distFromSpawn = Math.hypot(x - map.spawn.x, z - map.spawn.z);
    if (distFromSpawn < 24) continue;

    // Pick well-spaced straight sections on opposite sides of the city
    const tooClose = traps.some((t) => Math.hypot(t.x - x, t.z - z) < 42);
    if (tooClose) continue;

    traps.push({
      id: `trap-${cell.gx}-${cell.gz}`,
      x,
      z,
      radius: map.cellSize * 0.48,
      limitKmh: 80,
      yaw: cell.orientation === 90 || cell.orientation === 270 ? Math.PI / 2 : 0,
    });
    if (traps.length >= 2) break;
  }
  return traps;
}

function sanitizeLabel(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function validateCustomCityMap(
  raw: unknown,
): { ok: true; map: CityMapData } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Map data must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const width = Number(obj.width);
  const depth = Number(obj.depth);
  const cellSize = Number(obj.cellSize ?? 10);

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(depth) ||
    width < 6 ||
    width > 12 ||
    depth < 6 ||
    depth > 12
  ) {
    return { ok: false, error: 'Grid width and depth must be integers between 6 and 12.' };
  }
  if (!Number.isFinite(cellSize) || cellSize < 8 || cellSize > 12) {
    return { ok: false, error: 'Cell size must be between 8 and 12 meters.' };
  }
  if (!Array.isArray(obj.cells)) {
    return { ok: false, error: 'Map must include a cells array.' };
  }

  const byCoord = new Map<string, CityCell>();
  for (const item of obj.cells) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Every cell entry must be an object.' };
    }
    const c = item as Record<string, unknown>;
    const gx = Number(c.gx);
    const gz = Number(c.gz);
    const type = c.type as CellType;
    const orientation = Number(c.orientation ?? 0) as CellOrientation;

    if (
      !Number.isInteger(gx) ||
      !Number.isInteger(gz) ||
      gx < 0 ||
      gx >= width ||
      gz < 0 ||
      gz >= depth
    ) {
      return { ok: false, error: 'Cell coordinates are out of grid bounds.' };
    }
    if (!VALID_CELL_TYPES.has(type)) {
      return { ok: false, error: `Unsupported cell type: ${String(c.type)}` };
    }
    if (!VALID_ORIENTATIONS.has(orientation)) {
      return { ok: false, error: `Invalid orientation: ${String(c.orientation)}` };
    }

    const storiesRaw = Number(c.stories ?? 2);
    const stories = Number.isFinite(storiesRaw)
      ? Math.max(1, Math.min(6, Math.round(storiesRaw)))
      : 2;
    const paletteRaw = Number(c.paletteIndex ?? (gx + gz) % 6);
    const paletteIndex = Number.isFinite(paletteRaw)
      ? Math.abs(Math.round(paletteRaw)) % 6
      : 0;
    const roofRaw = Number(c.rooftopVariant ?? (gx * 3 + gz) % 3);
    const rooftopVariant = Number.isFinite(roofRaw)
      ? Math.abs(Math.round(roofRaw)) % 3
      : 0;

    byCoord.set(`${gx},${gz}`, {
      gx,
      gz,
      type,
      orientation,
      stories,
      paletteIndex,
      rooftopVariant,
      kerb: Boolean(c.kerb),
    });
  }

  // Fill any omitted coordinates cleanly with parks so grid is complete
  const normalizedCells: CityCell[] = [];
  for (let gz = 0; gz < depth; gz++) {
    for (let gx = 0; gx < width; gx++) {
      normalizedCells.push(
        byCoord.get(`${gx},${gz}`) ?? {
          gx,
          gz,
          type: 'park',
          orientation: 0,
        },
      );
    }
  }

  const drivable = normalizedCells.filter((c) => isDrivableCell(c.type));
  if (drivable.length < 4) {
    return {
      ok: false,
      error: 'Place at least 4 connected road or plaza tiles so the car has room to drive.',
    };
  }

  const spawnCell =
    drivable.find((c) => c.type === 'road-finish') ?? drivable[0];
  const spawnCenter = getCellWorldCenter(
    { width, depth, cellSize },
    spawnCell.gx,
    spawnCell.gz,
  );
  const spawnYaw =
    spawnCell.orientation === 90 || spawnCell.orientation === 270
      ? Math.PI / 2
      : 0;

  return {
    ok: true,
    map: {
      id: sanitizeLabel(obj.id, 'custom-city').toLowerCase().replace(/\s+/g, '-'),
      name: sanitizeLabel(obj.name, 'Custom City'),
      width,
      depth,
      cellSize,
      spawn: {
        x: spawnCenter.x,
        y: 0.95,
        z: spawnCenter.z,
        yaw: spawnYaw,
      },
      cells: normalizedCells,
    },
  };
}
