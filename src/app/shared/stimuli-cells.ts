import {stimuliScreenConstModel, stimuliScreenValues} from './screenModel';

/**
 * Règles d'affichage des cases d'une grille de stimuli (clé `visible`, lue par GazePlay-Learning).
 *
 * - Une case avec une image ou un son est toujours affichée.
 * - Une case vide est affichée seulement si l'utilisateur l'a demandé (`visible: true`).
 * - Une case non affichée n'est ni bonne ni mauvaise réponse et n'est pas sélectionnable.
 *
 * Données antérieures à la clé : l'ancien emplacement supprimé (`hidden: true`) et la case vide
 * sans `visible` sont non affichés ; une case avec un média est affichée.
 */

type CellLike = Partial<stimuliScreenValues> & {hidden?: boolean} | null | undefined;

/** Vrai si la case a une image ou un son. */
export function cellHasMedia(cell: CellLike): boolean {
  return !!cell && (!!cell.imageName || !!cell.soundName);
}

/** Vrai si la case est affichée au participant (voir les règles ci-dessus). */
export function isCellVisible(cell: CellLike): boolean {
  if (!cell || typeof cell !== 'object') return false;
  return cellHasMedia(cell) || cell.visible === true;
}

/** Nouvelle case : vide et non affichée. */
export function newStimuliCell(): stimuliScreenValues {
  return {
    imageId: '',
    imageName: '',
    imageFile: undefined,
    soundId: '',
    soundName: '',
    soundFile: undefined,
    goodAnswer: false,
    visible: false,
  };
}

/**
 * Met une case au format actuel (en place) : `visible` toujours renseigné, `hidden` retiré,
 * réponse « mauvaise » pour une case non affichée.
 */
export function normalizeStimuliCell(cell: CellLike): void {
  if (!cell || typeof cell !== 'object') return;
  const visible = isCellVisible(cell);
  cell.visible = visible;
  if (!visible) cell.goodAnswer = false;
  delete (cell as {hidden?: boolean}).hidden;
}

/** Applique `normalizeStimuliCell` à toutes les cases d'un dictionnaire `values[12]`. */
export function normalizeStimuliCells(cells: unknown): void {
  if (!cells || typeof cells !== 'object') return;
  for (const cell of Object.values(cells as Record<string, CellLike>)) {
    normalizeStimuliCell(cell);
  }
}

/** Met au format actuel les cases de tous les écrans de stimuli d'une liste. */
export function normalizeScreensCells(screens: unknown): void {
  if (!Array.isArray(screens)) return;
  for (const screen of screens) {
    if (screen?.type === stimuliScreenConstModel && Array.isArray(screen.values)) {
      normalizeStimuliCells(screen.values[12]);
    }
  }
}

/**
 * Nombre de cases affichées d'une grille. Sans dimensions, toutes les cases du dictionnaire
 * sont comptées ; sinon seules celles qui sont dans la grille.
 */
export function countVisibleCells(cells: unknown, rows?: unknown, cols?: unknown): number {
  if (!cells || typeof cells !== 'object') return 0;
  const total = Number(rows) * Number(cols);
  const limit = Number.isInteger(total) && total > 0 ? total : Infinity;
  return Object.entries(cells as Record<string, CellLike>)
    .filter(([key, cell]) => Number(key) < limit && isCellVisible(cell))
    .length;
}
