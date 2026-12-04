import {
  cellHasContent,
  cellHasMedia,
  countVisibleCells,
  exportStimuliCell,
  isCellVisible,
  newStimuliCell,
  normalizeScreensCells,
  normalizeStimuliCell,
  summarizeStimuliCells,
} from './stimuli-cells';

describe('stimuli-cells (affichage des cases)', () => {
  it('newStimuliCell → case vide non affichée', () => {
    const cell = newStimuliCell();
    expect(cell.visible).toBe(false);
    expect(cellHasMedia(cell)).toBe(false);
    expect(isCellVisible(cell)).toBe(false);
  });

  it('isCellVisible → « visible » décide, avec ou sans média', () => {
    expect(isCellVisible({imageName: 'chat.png', visible: false})).toBe(false);
    expect(isCellVisible({imageName: 'chat.png', visible: true})).toBe(true);
    expect(isCellVisible({soundName: 'miaou.mp3'})).toBe(true);
    expect(isCellVisible({imageName: '', soundName: '', visible: true})).toBe(true);
    expect(isCellVisible({imageName: '', soundName: '', visible: false})).toBe(false);
    expect(isCellVisible(null)).toBe(false);
    expect(isCellVisible(undefined)).toBe(false);
  });

  it('isCellVisible — données antérieures : case vide sans « visible » ou emplacement supprimé → non affichés', () => {
    expect(isCellVisible({imageName: '', soundName: '', hidden: false})).toBe(false);
    expect(isCellVisible({imageName: '', soundName: '', hidden: true})).toBe(false);
    expect(isCellVisible({imageName: 'a.png', hidden: false})).toBe(true);
  });

  it('normalizeStimuliCell → « visible » renseigné, « hidden » retiré, réponse conservée', () => {
    const hiddenSlot: any = {imageName: '', soundName: '', goodAnswer: true, hidden: true};
    const withMedia: any = {imageName: 'a.png', goodAnswer: true, hidden: false};
    const hiddenMedia: any = {imageName: 'b.png', goodAnswer: true, visible: false};
    normalizeStimuliCell(hiddenSlot);
    normalizeStimuliCell(withMedia);
    normalizeStimuliCell(hiddenMedia);

    expect(hiddenSlot).toStrictEqual({imageName: '', soundName: '', goodAnswer: true, visible: false});
    expect(withMedia).toStrictEqual({imageName: 'a.png', goodAnswer: true, visible: true});
    expect(hiddenMedia).toStrictEqual({imageName: 'b.png', goodAnswer: true, visible: false});
  });

  it('exportStimuliCell → case non affichée exportée en mauvaise réponse, case affichée inchangée', () => {
    const hiddenMedia: any = {imageName: 'b.png', goodAnswer: true, visible: false};
    const shown: any = {imageName: 'a.png', goodAnswer: true, visible: true};
    exportStimuliCell(hiddenMedia);
    exportStimuliCell(shown);

    expect(hiddenMedia).toStrictEqual({imageName: 'b.png', goodAnswer: false, visible: false});
    expect(shown).toStrictEqual({imageName: 'a.png', goodAnswer: true, visible: true});
    expect(() => exportStimuliCell(null)).not.toThrow();
  });

  it('cellHasContent → faux seulement pour une case vide non affichée', () => {
    expect(cellHasContent({imageName: '', soundName: '', visible: false})).toBe(false);
    expect(cellHasContent({imageName: '', soundName: '', visible: true})).toBe(true);
    expect(cellHasContent({imageName: 'a.png', visible: false})).toBe(true);
    expect(cellHasContent(undefined)).toBe(false);
  });

  it('summarizeStimuliCells → affichées (dont bonnes réponses), vides affichées, non affichées', () => {
    const cells = {
      0: {imageName: 'a.png', goodAnswer: true, visible: true},
      1: {imageName: 'b.png', goodAnswer: false, visible: true},
      2: {imageName: '', soundName: '', visible: true},
      3: {imageName: 'c.png', goodAnswer: true, visible: false},
      4: {imageName: '', soundName: '', visible: false},
      5: {imageName: 'hors-grille.png', visible: true},
    };
    expect(summarizeStimuliCells(cells, 1, 5)).toStrictEqual({visible: 3, good: 1, visibleEmpty: 1, hidden: 2});
    expect(summarizeStimuliCells(null)).toStrictEqual({visible: 0, good: 0, visibleEmpty: 0, hidden: 0});
  });

  it('normalizeScreensCells → seuls les écrans de stimuli sont modifiés', () => {
    const screens: any[] = [
      {type: 'transition', values: [true, 1]},
      {type: 'stimuli', values: [1, 2, false, 10, 1, 'Tout', 1, false, false, false, '', undefined,
        {0: {imageName: '', soundName: ''}, 1: {imageName: '', soundName: '', visible: true}}, '']},
    ];
    normalizeScreensCells(screens);

    expect(screens[0].values).toStrictEqual([true, 1]);
    expect(screens[1].values[12][0].visible).toBe(false);
    expect(screens[1].values[12][1].visible).toBe(true);
    expect(() => normalizeScreensCells(undefined)).not.toThrow();
  });

  it('countVisibleCells → cases affichées dans la grille uniquement', () => {
    const cells = {
      0: {imageName: 'a.png'},
      1: {visible: true},
      2: {visible: false},
      3: {imageName: 'hors-grille.png'},
    };
    expect(countVisibleCells(cells, 1, 3)).toBe(2);
    expect(countVisibleCells(cells)).toBe(3);
    expect(countVisibleCells(null)).toBe(0);
  });
});
