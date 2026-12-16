import type {
  CellOrientation,
  CellType,
  CityCell,
  CityMapData,
  ColliderBox,
  RoadNode,
} from './types.ts';

function isRoadCell(type: CellType): boolean {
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

      // Northern waterfront canal
      if (gz === 0) {
        cells.push(makeCell(gx, gz, 'water', 0));
        continue;
      }

      // Outer West & East harbor framing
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

      // Southern outer framing (keeps south-east spawn approach open)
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

      // Corners of outer racing loop (1..8 x 1..8)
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

      // Central 4-way cross intersection
      if (gx === 4 && gz === 4) {
        cells.push(makeCell(gx, gz, 'road-cross', 0));
        continue;
      }

      // T-junctions connecting cross avenues to perimeter loop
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

      // Start / finish straight on South Avenue
      if (gx === 5 && gz === 8) {
        cells.push(makeCell(gx, gz, 'road-finish', 90));
        continue;
      }

      // East-West avenues (North Harbor Ave gz=1, Mid Ave gz=4, South Ave gz=8)
      if (gz === 1 || gz === 4 || gz === 8) {
        cells.push(makeCell(gx, gz, 'road-straight', 90));
        continue;
      }

      // North-South avenues (West Ave gx=1, Central Ave gx=4, East Ave gx=8)
      if (gx === 1 || gx === 4 || gx === 8) {
        cells.push(makeCell(gx, gz, 'road-straight', 0));
        continue;
      }

      // NE quadrant: Central Park + drivable Stone Plaza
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

      // SE quadrant courtyard plaza opening onto Mid Ave
      if (gx === 6 && gz === 5) {
        cells.push(makeCell(gx, gz, 'plaza', 0));
        continue;
      }

      // Remaining inner block cells are stylized low-poly city buildings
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

  // Outer perimeter safety walls around the entire grid
  const worldHalfW = (map.width * map.cellSize) * 0.5;
  const worldHalfD = (map.depth * map.cellSize) * 0.5;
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
