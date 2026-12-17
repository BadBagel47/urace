import { HARBOR_GRID_MAP, validateCustomCityMap } from '../sim/cityMap.ts';
import type {
  CellOrientation,
  CellType,
  CityCell,
  CityMapData,
} from '../sim/types.ts';

interface BrushDef {
  id: string;
  label: string;
  type: CellType;
  stories?: number;
  kerb?: boolean;
  swatch: string;
  short: string;
}

const BRUSHES: BrushDef[] = [
  { id: 'road-straight', label: 'Road', type: 'road-straight', swatch: '#2e3440', short: 'RD' },
  { id: 'road-corner', label: 'Corner', type: 'road-corner', kerb: true, swatch: '#3d4554', short: 'CR' },
  { id: 'road-t', label: 'T-Junc', type: 'road-t', swatch: '#3a4250', short: 'TJ' },
  { id: 'road-cross', label: 'Cross', type: 'road-cross', swatch: '#454e5e', short: 'XX' },
  { id: 'road-finish', label: 'Finish', type: 'road-finish', swatch: '#e03428', short: 'FN' },
  { id: 'building-2', label: 'Bldg 2F', type: 'building', stories: 2, swatch: '#c95d47', short: '2F' },
  { id: 'building-4', label: 'Bldg 4F', type: 'building', stories: 4, swatch: '#4d7c8a', short: '4F' },
  { id: 'park', label: 'Park', type: 'park', swatch: '#5c8343', short: 'PK' },
  { id: 'plaza', label: 'Plaza', type: 'plaza', swatch: '#9c9589', short: 'PZ' },
  { id: 'water', label: 'Water', type: 'water', swatch: '#2a8ca8', short: 'WT' },
];

function orientArrow(orient: CellOrientation): string {
  if (orient === 90) return '→';
  if (orient === 180) return '↓';
  if (orient === 270) return '←';
  return '↑';
}

export class CityEditorModal {
  readonly dialog: HTMLDialogElement;
  private workingCells: CityCell[] = [];
  private width = 10;
  private depth = 10;
  private cellSize = 10;
  private selectedBrush: BrushDef = BRUSHES[0];
  private selectedOrient: CellOrientation = 90;

  private readonly gridEl: HTMLElement;
  private readonly orientEl: HTMLElement;
  private readonly errorEl: HTMLElement;
  private readonly jsonInput: HTMLTextAreaElement;
  private readonly cellButtons: HTMLButtonElement[] = [];

  constructor(
    parent: HTMLElement,
    initialMap: CityMapData,
    private readonly onApplyMap: (map: CityMapData) => void,
  ) {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'modal-dialog editor-dialog';
    this.dialog.setAttribute('closedby', 'any');
    this.dialog.setAttribute('aria-labelledby', 'editor-heading');

    this.dialog.innerHTML = `
      <div class="dialog-head">
        <h1 id="editor-heading">City Editor</h1>
        <button type="button" data-editor-close aria-label="Close city editor">Close</button>
      </div>

      <div class="editor-toolbar">
        <div class="brush-row" data-brush-row role="group" aria-label="Tile brushes"></div>
        <div class="editor-meta-row">
          <button type="button" data-editor-rotate aria-label="Rotate brush 90 degrees">
            <span>Rotate</span>
            <span class="orient-pill" data-orient-pill>→</span>
          </button>
          <button type="button" data-editor-reset-harbor>Reset Harbor</button>
        </div>
      </div>

      <div class="editor-grid" data-editor-grid role="grid" aria-label="10 by 10 city grid"></div>

      <p class="editor-error" data-editor-error role="alert" aria-live="polite"></p>

      <details class="editor-json-box">
        <summary>Import / Export JSON</summary>
        <div class="json-inner">
          <label for="editor-json-input" class="json-label">City JSON</label>
          <textarea id="editor-json-input" class="editor-textarea" rows="4" spellcheck="false"></textarea>
          <div class="json-actions">
            <button type="button" data-editor-copy>Copy JSON</button>
            <button type="button" data-editor-load>Load JSON</button>
          </div>
        </div>
      </details>

      <div class="editor-footer">
        <button type="button" class="btn-primary" data-editor-drive>Drive Map</button>
      </div>
    `;

    parent.appendChild(this.dialog);

    this.gridEl = this.dialog.querySelector('[data-editor-grid]') as HTMLElement;
    this.orientEl = this.dialog.querySelector('[data-orient-pill]') as HTMLElement;
    this.errorEl = this.dialog.querySelector('[data-editor-error]') as HTMLElement;
    this.jsonInput = this.dialog.querySelector('#editor-json-input') as HTMLTextAreaElement;

    const brushRow = this.dialog.querySelector('[data-brush-row]') as HTMLElement;
    for (const brush of BRUSHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'brush-btn';
      btn.dataset.brushId = brush.id;
      btn.setAttribute('aria-pressed', brush.id === this.selectedBrush.id ? 'true' : 'false');

      const dot = document.createElement('span');
      dot.className = 'brush-swatch';
      dot.style.backgroundColor = brush.swatch;

      const label = document.createElement('span');
      label.textContent = brush.label;

      btn.append(dot, label);
      btn.addEventListener('click', () => {
        this.selectedBrush = brush;
        for (const other of brushRow.querySelectorAll<HTMLButtonElement>('.brush-btn')) {
          other.setAttribute(
            'aria-pressed',
            other.dataset.brushId === brush.id ? 'true' : 'false',
          );
        }
      });
      brushRow.appendChild(btn);
    }

    this.dialog.querySelector('[data-editor-close]')?.addEventListener('click', () => {
      this.dialog.close();
    });

    this.dialog.querySelector('[data-editor-rotate]')?.addEventListener('click', () => {
      this.selectedOrient = ((this.selectedOrient + 90) % 360) as CellOrientation;
      this.orientEl.textContent = orientArrow(this.selectedOrient);
    });

    this.dialog.querySelector('[data-editor-reset-harbor]')?.addEventListener('click', () => {
      this.loadFromMap(HARBOR_GRID_MAP);
    });

    this.dialog.querySelector('[data-editor-copy]')?.addEventListener('click', async () => {
      this.syncJsonPreview();
      try {
        await navigator.clipboard?.writeText(this.jsonInput.value);
        this.setError('');
      } catch {
        this.jsonInput.select();
      }
    });

    this.dialog.querySelector('[data-editor-load]')?.addEventListener('click', () => {
      try {
        const parsed: unknown = JSON.parse(this.jsonInput.value);
        const res = validateCustomCityMap(parsed);
        if (!res.ok) {
          this.setError(res.error);
          return;
        }
        this.loadFromMap(res.map);
        this.setError('');
      } catch {
        this.setError('Invalid JSON syntax.');
      }
    });

    this.dialog.querySelector('[data-editor-drive]')?.addEventListener('click', () => {
      const candidate = this.buildCandidateMap();
      const res = validateCustomCityMap(candidate);
      if (!res.ok) {
        this.setError(res.error);
        return;
      }
      this.setError('');
      this.onApplyMap(res.map);
      this.dialog.close();
    });

    // Fallback light dismiss when dialog[closedby] is not natively supported
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      this.dialog.addEventListener('pointerdown', (e) => {
        const r = this.dialog.getBoundingClientRect();
        pressedOutside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
      });
      this.dialog.addEventListener('pointerup', (e) => {
        const r = this.dialog.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (pressedOutside && outside) this.dialog.close();
      });
    }

    this.loadFromMap(initialMap);
  }

  open(currentMap: CityMapData): void {
    this.loadFromMap(currentMap);
    this.setError('');
    this.dialog.showModal();
  }

  private setError(msg: string): void {
    this.errorEl.textContent = msg;
  }

  private loadFromMap(map: CityMapData): void {
    this.width = map.width;
    this.depth = map.depth;
    this.cellSize = map.cellSize;
    this.workingCells = map.cells.map((c) => ({ ...c }));
    this.renderGrid();
    this.syncJsonPreview();
  }

  private buildCandidateMap(): CityMapData {
    return {
      id: 'custom-city',
      name: 'Custom City',
      width: this.width,
      depth: this.depth,
      cellSize: this.cellSize,
      spawn: { x: 0, y: 0.95, z: 0, yaw: Math.PI / 2 },
      cells: this.workingCells.map((c) => ({ ...c })),
    };
  }

  private syncJsonPreview(): void {
    this.jsonInput.value = JSON.stringify(this.buildCandidateMap());
  }

  private renderGrid(): void {
    this.gridEl.innerHTML = '';
    this.cellButtons.length = 0;
    this.gridEl.style.gridTemplateColumns = `repeat(${this.width}, minmax(0, 1fr))`;

    const byCoord = new Map(
      this.workingCells.map((c) => [`${c.gx},${c.gz}`, c]),
    );

    for (let gz = 0; gz < this.depth; gz++) {
      for (let gx = 0; gx < this.width; gx++) {
        const cell = byCoord.get(`${gx},${gz}`) ?? {
          gx,
          gz,
          type: 'park' as CellType,
          orientation: 0 as CellOrientation,
        };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn';
        this.applyCellVisual(btn, cell);
        btn.addEventListener('click', () => {
          const idx = this.workingCells.findIndex(
            (c) => c.gx === gx && c.gz === gz,
          );
          const nextCell: CityCell = {
            gx,
            gz,
            type: this.selectedBrush.type,
            orientation: this.selectedOrient,
            stories: this.selectedBrush.stories,
            paletteIndex: (gx + gz) % 6,
            rooftopVariant: (gx * 3 + gz) % 3,
            kerb: this.selectedBrush.kerb,
          };
          if (idx >= 0) this.workingCells[idx] = nextCell;
          else this.workingCells.push(nextCell);
          this.applyCellVisual(btn, nextCell);
          this.syncJsonPreview();
          this.setError('');
        });
        this.cellButtons.push(btn);
        this.gridEl.appendChild(btn);
      }
    }
  }

  private applyCellVisual(btn: HTMLButtonElement, cell: CityCell): void {
    const brush =
      BRUSHES.find(
        (b) =>
          b.type === cell.type &&
          (b.stories === undefined || b.stories === (cell.stories ?? 2)),
      ) ?? BRUSHES[0];
    btn.style.backgroundColor = brush.swatch;
    const arrow =
      cell.type === 'road-straight' ||
      cell.type === 'road-corner' ||
      cell.type === 'road-t' ||
      cell.type === 'road-finish'
        ? orientArrow(cell.orientation)
        : '';
    btn.textContent = `${brush.short}${arrow}`;
    btn.setAttribute(
      'aria-label',
      `Column ${cell.gx + 1} row ${cell.gz + 1}: ${brush.label}`,
    );
  }
}
