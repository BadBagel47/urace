import { describe, expect, it } from 'vitest';
import {
  buildCityColliders,
  generateRoadGraph,
  getCellWorldCenter,
  HARBOR_GRID_MAP,
  isDrivableCell,
} from '../src/sim/cityMap.ts';

describe('HARBOR_GRID_MAP and modular city generation', () => {
  it('places spawn on a drivable cell free of all colliders', () => {
    const colliders = buildCityColliders(HARBOR_GRID_MAP);
    expect(colliders.length).toBeGreaterThan(10);

    const { spawn } = HARBOR_GRID_MAP;
    let foundCell = false;
    for (const cell of HARBOR_GRID_MAP.cells) {
      const center = getCellWorldCenter(HARBOR_GRID_MAP, cell.gx, cell.gz);
      if (
        Math.abs(center.x - spawn.x) < 0.01 &&
        Math.abs(center.z - spawn.z) < 0.01
      ) {
        expect(isDrivableCell(cell.type)).toBe(true);
        foundCell = true;
      }
    }
    expect(foundCell).toBe(true);

    for (const col of colliders) {
      const insideX = Math.abs(spawn.x - col.cx) < col.hx + 0.6;
      const insideZ = Math.abs(spawn.z - col.cz) < col.hz + 0.6;
      expect(insideX && insideZ).toBe(false);
    }
  });

  it('builds a connected road graph across all drivable cells', () => {
    const graph = generateRoadGraph(HARBOR_GRID_MAP);
    expect(graph.length).toBeGreaterThan(25);

    const nodeMap = new Map(graph.map((n) => [`${n.gx},${n.gz}`, n]));
    const visited = new Set<string>();
    const queue = [graph[0]];
    visited.add(`${graph[0].gx},${graph[0].gz}`);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const n of curr.neighbors) {
        const key = `${n.gx},${n.gz}`;
        if (!visited.has(key) && nodeMap.has(key)) {
          visited.add(key);
          queue.push(nodeMap.get(key)!);
        }
      }
    }

    expect(visited.size).toBe(graph.length);
  });
});
