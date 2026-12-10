import {stimuliScreenConstModel, stimuliScreenValues} from './screenModel';

/**
 * Règles des cases d'une grille de stimuli (clé `visible`, lue par GazePlay-Learning).
 *
 * Trois sortes d'emplacements (décision du 09/12/2026) :
 * - **case affichée** : une nouvelle case (« + », lignes ou colonnes ajoutées, nouvel écran) est
 *   vide et affichée ;
 * - **case non affichée** : seulement si l'utilisateur choisit « Afficher la case : Non » (sert à
 *   décaler les images pendant la passation). Une case vide non affichée qui reçoit son premier
 *   média devient affichée ; sinon, ajouter ou retirer un média ne change pas l'affichage ;
 * - **emplacement vide** (`emptySlot: true`) : ce que devient une case supprimée. Rien dedans,
 *   une seule action (« Transformer en case », qui en fait une case vide affichée). Une ligne ou
 *   une colonne qui n'a plus que des emplacements vides est retirée de la grille.
 *
 * Une case non affichée n'est pas sélectionnable. Sa réponse est conservée dans les données
 * de l'application (elle revient si la case est réaffichée), mais exportée « mauvaise » dans
 * le `.zip` (`exportStimuliCell`). Ses médias sont exportés et contrôlés comme les autres.
 * Un emplacement vide est exporté dans le `.zip` comme une case vide non affichée (sans la clé
 * `emptySlot`, inconnue de Learning) ; le `.gpSave` et les sauvegardes gardent la clé.
 *
 * Données antérieures à la clé `visible` : l'ancien emplacement supprimé (`hidden: true`) et la
 * case vide sans `visible` sont non affichés ; une case avec un média sans `visible` est affichée.
 */

type CellLike = Partial<stimuliScreenValues> & {hidden?: boolean} | null | undefined;

/** Vrai pour un emplacement vide (case supprimée), sans contenu ni réglage. */
export function isEmptySlot(cell: CellLike): boolean {
  return !!cell && typeof cell === 'object' && cell.emptySlot === true;
}

/** Vrai si la case a une image ou un son. */
export function cellHasMedia(cell: CellLike): boolean {
  return !!cell && (!!cell.imageName || !!cell.soundName);
}

/** Vrai si la case est affichée au participant (voir les règles ci-dessus). */
export function isCellVisible(cell: CellLike): boolean {
  if (!cell || typeof cell !== 'object') return false;
  if (cell.hidden === true || cell.emptySlot === true) return false;
  if (typeof cell.visible === 'boolean') return cell.visible;
  return cellHasMedia(cell);
}

/**
 * Vrai pour une case (affichée ou non, avec ou sans média), faux pour un emplacement vide.
 * Une case absente du dictionnaire (anciennes données) compte comme une case vide non affichée.
 */
export function isStimuliCase(cell: CellLike): boolean {
  return !isEmptySlot(cell);
}

/** Nouvelle case : vide et affichée. */
export function newStimuliCell(): stimuliScreenValues {
  return {
    imageId: '',
    imageName: '',
    imageFile: undefined,
    soundId: '',
    soundName: '',
    soundFile: undefined,
    goodAnswer: false,
    visible: true,
  };
}

/** Case vide non affichée : ce qu'était une case absente dans les anciennes données. */
export function hiddenStimuliCell(): stimuliScreenValues {
  return {...newStimuliCell(), visible: false};
}

/** Emplacement vide : ce que devient une case supprimée. */
export function emptySlotCell(): stimuliScreenValues {
  return {...newStimuliCell(), visible: false, emptySlot: true};
}

/**
 * Met une case au format actuel (en place) : `visible` toujours renseigné, `hidden` retiré.
 * La réponse est conservée, même pour une case non affichée.
 */
export function normalizeStimuliCell(cell: CellLike): void {
  if (!cell || typeof cell !== 'object') return;
  cell.visible = isCellVisible(cell);
  delete (cell as {hidden?: boolean}).hidden;
  if (cell.emptySlot !== true) delete cell.emptySlot;
}

/**
 * Case telle qu'exportée dans le `.zip` lu par GazePlay-Learning (en place) : format actuel,
 * une case non affichée n'est jamais une bonne réponse (le participant ne peut pas la choisir)
 * et un emplacement vide devient une case vide non affichée (clé `emptySlot` retirée).
 */
export function exportStimuliCell(cell: CellLike): void {
  normalizeStimuliCell(cell);
  if (cell && typeof cell === 'object' && !cell.visible) cell.goodAnswer = false;
  if (cell && typeof cell === 'object') delete cell.emptySlot;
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
  /** Cases non affichées, avec ou sans média (emplacements vides exclus). */
  hidden: number;
  /** Emplacements vides. */
  emptySlots: number;
}

export function summarizeStimuliCells(cells: unknown, rows?: unknown, cols?: unknown): StimuliCellsSummary {
  const summary: StimuliCellsSummary = {visible: 0, good: 0, visibleEmpty: 0, hidden: 0, emptySlots: 0};
  for (const cell of gridCells(cells, rows, cols)) {
    if (isEmptySlot(cell)) {
      summary.emptySlots++;
      continue;
    }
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
