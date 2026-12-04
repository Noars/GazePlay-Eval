import {stimuliScreenConstModel, stimuliScreenValues} from './screenModel';

/**
 * Règles d'affichage des cases d'une grille de stimuli (clé `visible`, lue par GazePlay-Learning).
 *
 * - L'utilisateur choisit d'afficher ou non chaque case (« Afficher la case »), qu'elle ait
 *   un média ou non. Une nouvelle case est vide et non affichée ; recevoir son premier média
 *   l'affiche ; ensuite, ajouter ou retirer un média ne change plus son affichage.
 * - Une case non affichée n'est pas sélectionnable. Sa réponse est conservée dans les données
 *   de l'application (elle revient si la case est réaffichée), mais exportée « mauvaise » dans
 *   le `.zip` (`exportStimuliCell`). Ses médias sont exportés et contrôlés comme les autres.
 *
 * Données antérieures à la clé : l'ancien emplacement supprimé (`hidden: true`) et la case vide
 * sans `visible` sont non affichés ; une case avec un média sans `visible` est affichée.
 */

type CellLike = Partial<stimuliScreenValues> & {hidden?: boolean} | null | undefined;

/** Vrai si la case a une image ou un son. */
export function cellHasMedia(cell: CellLike): boolean {
  return !!cell && (!!cell.imageName || !!cell.soundName);
}

/** Vrai si la case est affichée au participant (voir les règles ci-dessus). */
export function isCellVisible(cell: CellLike): boolean {
  if (!cell || typeof cell !== 'object') return false;
  if (cell.hidden === true) return false;
  if (typeof cell.visible === 'boolean') return cell.visible;
  return cellHasMedia(cell);
}

/** Vrai si la case est affichée ou a un média (sinon : case vide non affichée, sans contenu). */
export function cellHasContent(cell: CellLike): boolean {
  return isCellVisible(cell) || cellHasMedia(cell);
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
 * Met une case au format actuel (en place) : `visible` toujours renseigné, `hidden` retiré.
 * La réponse est conservée, même pour une case non affichée.
 */
export function normalizeStimuliCell(cell: CellLike): void {
  if (!cell || typeof cell !== 'object') return;
  cell.visible = isCellVisible(cell);
  delete (cell as {hidden?: boolean}).hidden;
}

/**
 * Case telle qu'exportée dans le `.zip` lu par GazePlay-Learning (en place) : format actuel,
 * et une case non affichée n'est jamais une bonne réponse (le participant ne peut pas la choisir).
 */
export function exportStimuliCell(cell: CellLike): void {
  normalizeStimuliCell(cell);
  if (cell && typeof cell === 'object' && !cell.visible) cell.goodAnswer = false;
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
  return gridCells(cells, rows, cols).filter(isCellVisible).length;
}

/** Résumé d'une grille (cases dans la grille uniquement). */
export interface StimuliCellsSummary {
  /** Cases affichées, vides ou non. */
  visible: number;
  /** Cases affichées qui sont de bonnes réponses. */
  good: number;
  /** Cases affichées sans image ni son. */
  visibleEmpty: number;
  /** Cases non affichées, avec ou sans média. */
  hidden: number;
}

export function summarizeStimuliCells(cells: unknown, rows?: unknown, cols?: unknown): StimuliCellsSummary {
  const summary: StimuliCellsSummary = {visible: 0, good: 0, visibleEmpty: 0, hidden: 0};
  for (const cell of gridCells(cells, rows, cols)) {
    if (!isCellVisible(cell)) {
      summary.hidden++;
      continue;
    }
    summary.visible++;
    if (cell?.goodAnswer === true) summary.good++;
    if (!cellHasMedia(cell)) summary.visibleEmpty++;
  }
  return summary;
}

/**
 * Cases d'un dictionnaire `values[12]` qui sont dans la grille. Sans dimensions valides,
 * toutes les cases du dictionnaire.
 */
function gridCells(cells: unknown, rows?: unknown, cols?: unknown): CellLike[] {
  if (!cells || typeof cells !== 'object') return [];
  const total = Number(rows) * Number(cols);
  const limit = Number.isInteger(total) && total > 0 ? total : Infinity;
  return Object.entries(cells as Record<string, CellLike>)
    .filter(([key]) => Number(key) < limit)
    .map(([, cell]) => cell);
}
