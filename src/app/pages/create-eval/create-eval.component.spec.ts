import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {CreateEvalComponent, PREVIEW_CELL_MAX, PREVIEW_CELL_MIN, previewCellSize} from './create-eval.component';
import {SaveService} from '../../services/save/save.service';
import {UpdateScreensService} from '../../services/updateScreens/update-screens.service';
import {AutoSaveService} from '../../services/auto-save/auto-save.service';
import {MediaLibraryService} from '../../core/media/media-library.service';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import {FlashService} from '../../services/flash-message/flash.service';
import {screenTypeModel} from '../../shared/screenModel';
import type {Mocked} from 'vitest';
import {createSpyObj} from '../../testing/spy-obj';

describe('CreateEvalComponent', () => {
  let component: CreateEvalComponent;
  let fixture: ComponentFixture<CreateEvalComponent>;
  let routerSpy: Mocked<Router>;
  let saveServiceSpy: Mocked<SaveService>;
  let autoSaveSpy: Mocked<AutoSaveService>;
  let mediaSpy: Mocked<MediaLibraryService>;
  let confirmSpy: Mocked<ConfirmService>;

  function stimuliScreen(name = 'Grille'): screenTypeModel {
    return {
      name, type: 'stimuli',
      values: [1, 2, false, 10, 1, 'Tout', 1, false, false, true, 'bip.mp3', undefined, {
        0: {imageName: 'chat.png', imageId: 'TestEval/chat.png', soundName: '', soundId: '', goodAnswer: true, hidden: false},
        1: {imageName: '', imageId: '', soundName: 'miaou.mp3', soundId: 'TestEval/miaou.mp3', goodAnswer: false, hidden: false},
      }, 'TestEval/bip.mp3'],
    };
  }

  beforeEach(async () => {
    routerSpy = createSpyObj('Router', ['navigate']);
    routerSpy.navigate.mockReturnValue(Promise.resolve(true));

    saveServiceSpy = createSpyObj('SaveService', ['saveDataAuto']);
    saveServiceSpy.dataAuto = {
      nomEval: 'TestEval',
      format: 'Csv&Xlsx',
      infoParticipant: [],
      globalParamsTransitionScreen: [true, 3, false, false, 0],
      globalParamsInstructionScreen: [true, 10, true, 'Texte', false, 1],
      globalParamsStimuliScreen: [2, 3, false, 10, 1, 1, false, false],
      listScreens: [],
      step: 3
    };
    autoSaveSpy = createSpyObj('AutoSaveService', ['autoSave']);
    mediaSpy = createSpyObj('MediaLibraryService', ['resolve', 'addReference', 'release']);
    mediaSpy.resolve.mockReturnValue(Promise.resolve(undefined));
    mediaSpy.addReference.mockReturnValue(Promise.resolve());
    mediaSpy.release.mockReturnValue(Promise.resolve(true));
    confirmSpy = createSpyObj('ConfirmService', ['confirm']);
    confirmSpy.confirm.mockReturnValue(Promise.resolve(true));

    await TestBed.configureTestingModule({
      imports: [CreateEvalComponent],
      providers: [
        UpdateScreensService,
        {provide: Router, useValue: routerSpy},
        {provide: SaveService, useValue: saveServiceSpy},
        {provide: AutoSaveService, useValue: autoSaveSpy},
        {provide: MediaLibraryService, useValue: mediaSpy},
        {provide: ConfirmService, useValue: confirmSpy},
        {provide: FlashService, useValue: createSpyObj('FlashService', ['show'])},
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreateEvalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // ngOnInit → loadData()
  });

  it('devrait être créé avec un état vide explicite', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Aucun écran pour l\'instant');
  });

  // ─── Ajout ────────────────────────────────────────────────────────────────

  it('addScreen() sans type → écran de transition « Ecran 1 », sélectionné et sauvegardé', () => {
    component.addScreen();

    expect(component.listScreens.length).toBe(1);
    expect(component.listScreens[0].type).toBe('transition');
    expect(component.listScreens[0].name).toBe('Ecran 1');
    expect(component.listScreens[0].values[1]).toBe(3); // paramètre global appliqué
    expect(component.selectedScreen).toBe(component.listScreens[0]);
    expect(component.indexSelectedScreen).toBe(0);
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('create-eval');
  });

  it('addScreen(stimuli) → grille pré-remplie avec les paramètres globaux', () => {
    component.addScreen('stimuli');
    const screen = component.listScreens[0];
    expect(screen.type).toBe('stimuli');
    expect(screen.values[0]).toBe(2);
    expect(screen.values[1]).toBe(3);
  });

  it('addScreen(instruction) → écran d\'instruction', () => {
    component.addScreen('instruction');
    expect(component.listScreens[0].type).toBe('instruction');
    expect(component.listScreens[0].values[3]).toBe('Texte');
  });

  it('noms par défaut uniques même après suppression', async () => {
    component.addScreen();
    component.addScreen();
    await component.removeScreen(component.listScreens[0], false);
    component.addScreen();
    const names = component.listScreens.map(s => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  // ─── Suppression ──────────────────────────────────────────────────────────

  it('removeScreen → demande confirmation puis retire l\'écran', async () => {
    const screenA: screenTypeModel = {name: 'Ecran 1', type: 'transition', values: []};
    const screenB: screenTypeModel = {name: 'Ecran 2', type: 'transition', values: []};
    component.listScreens = [screenA, screenB];
    component.selectedScreen = screenA;

    await component.removeScreen(screenB);

    expect(confirmSpy.confirm).toHaveBeenCalledWith(expect.objectContaining({tone: 'danger'}));
    expect(component.listScreens).toStrictEqual([screenA]);
    expect(component.selectedScreen).toBe(screenA);
    expect(saveServiceSpy.saveDataAuto).toHaveBeenCalled();
  });

  it('removeScreen — confirmation refusée → rien ne change', async () => {
    const screen: screenTypeModel = {name: 'Ecran 1', type: 'transition', values: []};
    component.listScreens = [screen];
    confirmSpy.confirm.mockReturnValue(Promise.resolve(false));

    await component.removeScreen(screen);

    expect(component.listScreens.length).toBe(1);
  });

  it('removeScreen — écran sélectionné → l\'écran voisin devient sélectionné', async () => {
    const screenA: screenTypeModel = {name: 'A', type: 'transition', values: []};
    const screenB: screenTypeModel = {name: 'B', type: 'transition', values: []};
    component.listScreens = [screenA, screenB];
    component.selectScreen(screenA, 0);

    await component.removeScreen(screenA);

    expect(component.selectedScreen).toBe(screenB);
    expect(component.indexSelectedScreen).toBe(0);
  });

  it('removeScreen — dernier écran → plus aucune sélection', async () => {
    const screen: screenTypeModel = {name: 'A', type: 'transition', values: []};
    component.listScreens = [screen];
    component.selectScreen(screen, 0);

    await component.removeScreen(screen);

    expect(component.selectedScreen).toBeNull();
  });

  it('removeScreen — écran de stimuli → libère ses médias (image, son de case, son global)', async () => {
    const screen = stimuliScreen();
    component.listScreens = [screen];

    await component.removeScreen(screen);
    await fixture.whenStable();

    expect(mediaSpy.release).toHaveBeenCalledWith('TestEval/chat.png', 'image');
    expect(mediaSpy.release).toHaveBeenCalledWith('TestEval/miaou.mp3', 'sound');
    expect(mediaSpy.release).toHaveBeenCalledWith('TestEval/bip.mp3', 'sound');
  });

  // ─── Duplication ──────────────────────────────────────────────────────────

  it('duplicateScreen → copie insérée après l\'original, références de médias ajoutées', async () => {
    const screen = stimuliScreen('Grille');
    component.listScreens = [screen, {name: 'Fin', type: 'transition', values: []}];

    await component.duplicateScreen(screen, 0);

    expect(component.listScreens.length).toBe(3);
    expect(component.listScreens[1].name).toBe('Grille (copie)');
    expect(component.listScreens[1]).not.toBe(screen);
    expect(component.listScreens[1].values[12][0].imageName).toBe('chat.png');
    expect(mediaSpy.addReference).toHaveBeenCalledWith('TestEval/chat.png');
    expect(mediaSpy.addReference).toHaveBeenCalledWith('TestEval/miaou.mp3');
    expect(mediaSpy.addReference).toHaveBeenCalledWith('TestEval/bip.mp3');
    expect(component.selectedScreen).toBe(component.listScreens[1]);
  });

  it('duplicateScreen — modifier la copie ne modifie pas l\'original', async () => {
    const screen = stimuliScreen();
    component.listScreens = [screen];
    await component.duplicateScreen(screen, 0);

    component.listScreens[1].values[12][0].goodAnswer = false;

    expect(screen.values[12][0].goodAnswer).toBe(true);
  });

  // ─── Ordre ────────────────────────────────────────────────────────────────

  it('moveScreen → déplace l\'écran et conserve la sélection', () => {
    const a: screenTypeModel = {name: 'A', type: 'transition', values: []};
    const b: screenTypeModel = {name: 'B', type: 'transition', values: []};
    component.listScreens = [a, b];
    component.selectScreen(a, 0);

    component.moveScreen(0, 1);

    expect(component.listScreens).toStrictEqual([b, a]);
    expect(component.indexSelectedScreen).toBe(1);
    expect(component.announcement).toContain('position 2');
  });

  it('moveScreen — hors limites → rien ne change', () => {
    const a: screenTypeModel = {name: 'A', type: 'transition', values: []};
    component.listScreens = [a];
    component.moveScreen(0, -1);
    expect(component.listScreens).toStrictEqual([a]);
  });

  it('drop → réordonne listScreens et suit l\'écran sélectionné', () => {
    const a: screenTypeModel = {name: 'A', type: 'transition', values: []};
    const b: screenTypeModel = {name: 'B', type: 'transition', values: []};
    const c: screenTypeModel = {name: 'C', type: 'transition', values: []};
    component.listScreens = [a, b, c];
    component.selectScreen(a, 0);

    component.drop({previousIndex: 0, currentIndex: 2});

    expect(component.listScreens).toStrictEqual([b, c, a]);
    expect(component.indexSelectedScreen).toBe(2);
  });

  // ─── Sélection, renommage, aperçu ─────────────────────────────────────────

  it('selectScreen → met à jour selectedScreen et indexSelectedScreen', () => {
    const screen: screenTypeModel = {name: 'A', type: 'transition', values: []};
    component.selectScreen(screen, 3);
    expect(component.selectedScreen).toBe(screen);
    expect(component.indexSelectedScreen).toBe(3);
  });

  it('getNameCurrentScreen / getTypeCurrentScreen', () => {
    expect(component.getNameCurrentScreen()).toBe('');
    component.selectedScreen = stimuliScreen('Grille');
    expect(component.getNameCurrentScreen()).toBe('Grille');
    expect(component.getTypeCurrentScreen()).toBe('Écran de stimuli');
  });

  it('screenSummary → résumé lisible par type', () => {
    expect(component.screenSummary(stimuliScreen())).toBe('Grille 1 × 2');
    expect(component.screenSummary({name: 'P', type: 'transition', values: [true, 2]})).toBe('Pause de 2 s');
    expect(component.screenSummary({name: 'I', type: 'instruction', values: [false, 1, true, 'Image', 'a.png']})).toBe('Image : a.png');
  });

  it('editNameScreen → active le renommage ; exitInputScreen → le termine et sauvegarde', () => {
    const screen: screenTypeModel = {name: '', type: 'transition', values: []};
    component.listScreens = [screen];

    component.editNameScreen(screen, false, 0);
    expect(component.renamingIndex).toBe(0);
    expect(component.editNameScreenDisable).toBe(false);

    component.exitInputScreen();
    expect(component.renamingIndex).toBe(-1);
    expect(component.editNameScreenDisable).toBe(true);
    expect(screen.name).toBe('Ecran 1'); // un nom vide est remplacé
    expect(saveServiceSpy.saveDataAuto).toHaveBeenCalled();
  });

  it('getStimuliCells → une entrée par case de la grille sélectionnée', () => {
    component.selectedScreen = stimuliScreen();
    expect(component.getStimuliCells().length).toBe(2);
  });

  it('hasSounds → vrai si une case visible a un son', () => {
    component.selectedScreen = stimuliScreen();
    expect(component.hasSounds()).toBe(true);
  });

  it('onModifyScreenChange → remplace l\'écran édité et ferme l\'éditeur', () => {
    const original: screenTypeModel = {name: 'A', type: 'transition', values: []};
    const edited: screenTypeModel = {name: 'A', type: 'instruction', values: [false, 1, false, 'Image', '']};
    component.listScreens = [original];
    component.indexSelectedScreen = 0;
    component.isModifyScreen = true;

    component.onModifyScreenChange({screen: edited, flag: false});

    expect(component.listScreens[0]).toBe(edited);
    expect(component.isModifyScreen).toBe(false);
    expect(saveServiceSpy.saveDataAuto).toHaveBeenCalled();
  });

  // ─── Fichiers non lus par GazePlay-Learning ──────────────────────────────

  /** Grille de 3 cases : image .svg, son .m4a, case valide. */
  function unsupportedStimuliScreen(): screenTypeModel {
    return {
      name: 'Incompatible', type: 'stimuli',
      values: [1, 3, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, {
        0: {imageName: 'papillon.svg', imageId: 'TestEval/papillon.svg', soundName: '', soundId: '', goodAnswer: true, hidden: false},
        1: {imageName: '', imageId: '', soundName: 'miaou.m4a', soundId: 'TestEval/miaou.m4a', goodAnswer: false, hidden: false},
        2: {imageName: 'chat.png', imageId: 'TestEval/chat.png', soundName: 'bip.mp3', soundId: 'TestEval/bip.mp3', goodAnswer: false, hidden: false},
      }, ''],
    };
  }

  function showScreen(screen: screenTypeModel): HTMLElement {
    component.listScreens = [screen];
    component.selectScreen(screen, 0);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('aperçu — triangle jaune sur les cases dont un fichier est incompatible, comme dans l\'éditeur', () => {
    const el = showScreen(unsupportedStimuliScreen());
    const cells = el.querySelectorAll('.stimuli-preview__cell');

    expect(cells[0].querySelector('.stimuli-preview__warning')).not.toBeNull(); // image .svg
    expect(cells[1].querySelector('.stimuli-preview__warning')).not.toBeNull(); // son .m4a
    expect(cells[2].querySelector('.stimuli-preview__warning')).toBeNull();
  });

  it('aperçu — avertissement listant les fichiers, et écran signalé dans la liste', () => {
    const el = showScreen(unsupportedStimuliScreen());

    expect(el.querySelector('#preview-unsupported')?.textContent).toContain('papillon.svg, miaou.m4a');
    expect(el.querySelector('.screen-item__warning')).not.toBeNull();
    // Triangle seul dans la liste (colonne étroite) ; texte complet pour les lecteurs d'écran et en info-bulle.
    expect(el.querySelector('#screen-select-0')?.textContent).toContain('Fichiers non lus par GazePlay-Learning');
    expect(el.querySelector('.screen-item__warning')?.getAttribute('title')).toBe('Fichiers non lus par GazePlay-Learning');
  });

  it('aperçu — case non affichée hachurée, case vide affichée numérotée', () => {
    const el = showScreen({
      name: 'Cases vides', type: 'stimuli',
      values: [1, 3, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, {
        0: {imageName: 'chat.png', imageId: 'TestEval/chat.png', soundName: '', soundId: '', goodAnswer: true, visible: true},
        1: {imageName: '', imageId: '', soundName: '', soundId: '', goodAnswer: false, visible: true},
        2: {imageName: '', imageId: '', soundName: '', soundId: '', goodAnswer: false, visible: false},
      }, ''],
    });
    const cells = el.querySelectorAll('.stimuli-preview__cell');

    expect(Array.from(cells).map(cell => cell.classList.contains('is-hidden'))).toStrictEqual([false, false, true]);
    expect(cells[1].textContent).toContain('2');
    expect(cells[2].querySelector('.stimuli-preview__badge')).toBeNull();
    expect(el.querySelector('#preview-no-visible-cell')).toBeNull();
  });

  it('aperçu — case masquée avec une image : hachurée, image montrée, sans pastille de réponse', () => {
    const el = showScreen({
      name: 'Case masquée', type: 'stimuli',
      values: [1, 2, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, {
        0: {imageName: 'chat.png', imageId: 'TestEval/chat.png', soundName: '', soundId: '', goodAnswer: true, visible: true},
        1: {imageName: 'chien.png', imageId: 'TestEval/chien.png', soundName: '', soundId: '', goodAnswer: true, visible: false},
      }, ''],
    });
    const cells = el.querySelectorAll('.stimuli-preview__cell');

    expect(cells[1].classList).toContain('is-hidden');
    expect(cells[1].textContent).toContain('chien.png');
    expect(cells[1].querySelector('.stimuli-preview__badge')).toBeNull();
  });

  it('aperçu — pastille du numéro sur chaque case, état des cases vides, comme dans l\'éditeur', () => {
    const el = showScreen({
      name: 'Grille', type: 'stimuli',
      values: [1, 3, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, {
        0: {imageName: 'chat.png', imageId: 'TestEval/chat.png', soundName: 'miaou.mp3', soundId: '', goodAnswer: true, visible: true},
        1: {imageName: '', imageId: '', soundName: '', soundId: '', goodAnswer: false, visible: true},
        2: {imageName: '', imageId: '', soundName: '', soundId: '', goodAnswer: false, visible: false},
      }, ''],
    });
    const cells = Array.from(el.querySelectorAll('.stimuli-preview__cell'));

    expect(cells.map(cell => cell.querySelector('.stimuli-preview__number')?.textContent?.trim())).toStrictEqual(['1', '2', '3']);
    expect(cells.map(cell => cell.querySelector('.stimuli-preview__state')?.textContent?.trim()))
      .toStrictEqual([undefined, 'Case vide affichée', 'Case vide non affichée']);
    expect(cells[0].textContent).toContain('miaou.mp3');
  });

  it('aperçu — réglages de l\'écran en lecture seule et résumé des cases', () => {
    const el = showScreen({
      name: 'Grille', type: 'stimuli',
      values: [1, 2, false, 10, 1, 'Tout', 1, true, true, false, '', undefined, {
        0: {imageName: 'chat.png', imageId: '', soundName: '', soundId: '', goodAnswer: true, visible: true},
        1: {imageName: 'chien.png', imageId: '', soundName: '', soundId: '', goodAnswer: false, visible: false},
      }, ''],
    });

    const settings = Array.from(el.querySelectorAll('.preview-settings li')).map(li => li.textContent?.replace(/\s+/g, ' ').trim());
    expect(settings).toStrictEqual([
      'Grille 1 × 2', 'Passage sans limite', 'Sélection 1 · Tout', 'Fixation 1 s',
      'Comportement ordre aléatoire · cachés après sélection', 'Son de l\'écran aucun',
    ]);
    const summary = Array.from(el.querySelectorAll('.grid-summary li')).map(li => li.textContent?.trim());
    expect(summary).toStrictEqual([
      'Cases affichées : 1 (dont 1 bonne(s) réponse(s))', 'Cases vides affichées : 0', 'Cases non affichées : 1', 'Emplacements vides : 0',
    ]);
  });

  it('aperçu — taille des cases adaptée à la largeur, textes masqués sur les petites cases', () => {
    const el = showScreen(unsupportedStimuliScreen());
    component.previewWidth = 1000;
    fixture.detectChanges();
    expect(component.cellSize).toBe(PREVIEW_CELL_MAX);
    expect(el.querySelector('.stimuli-preview')?.classList).not.toContain('is-compact');

    component.previewWidth = 200;
    fixture.detectChanges();
    expect(component.cellSize).toBe(PREVIEW_CELL_MIN);
    expect(el.querySelector('.stimuli-preview')?.classList).toContain('is-compact');
  });

  it('previewCellSize → ligne de cases ajustée à la largeur, entre le minimum et le maximum', () => {
    expect(previewCellSize(0, 3)).toBe(PREVIEW_CELL_MIN);
    expect(previewCellSize(1000, 2)).toBe(PREVIEW_CELL_MAX);
    expect(previewCellSize(316, 3)).toBe(100); // (316 - 2 × 8) / 3
    expect(previewCellSize(300, 10)).toBe(PREVIEW_CELL_MIN);
    expect(previewCellSize(500, 'x')).toBe(PREVIEW_CELL_MAX);
  });

  it('aperçu — aucune case affichée → avertissement', () => {
    const el = showScreen({
      name: 'Rien', type: 'stimuli',
      values: [1, 2, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, {
        0: {imageName: '', soundName: '', goodAnswer: false, visible: false},
        1: {imageName: '', soundName: '', goodAnswer: false, hidden: true},
      }, ''],
    });

    expect(el.querySelector('#preview-no-visible-cell')?.textContent).toContain('Aucune case n\'est affichée');
  });

  it('aperçu — écran sans fichier incompatible → ni triangle ni avertissement', () => {
    const el = showScreen(stimuliScreen());

    expect(el.querySelector('.stimuli-preview__warning')).toBeNull();
    expect(el.querySelector('#preview-unsupported')).toBeNull();
    expect(el.querySelector('.screen-item__warning')).toBeNull();
  });

  it('aperçu — son de case incompatible : bouton désactivé et aucune lecture', async () => {
    const el = showScreen(unsupportedStimuliScreen());
    const button = el.querySelector('#preview-sound-1') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('format non lu par GazePlay-Learning');
    expect((el.querySelector('#preview-sound-2') as HTMLButtonElement).disabled).toBe(false);

    await component.toggleCellSound(1);
    expect(mediaSpy.resolve).not.toHaveBeenCalledWith('TestEval/miaou.m4a', 'sound');
    expect(component.playingSoundCell).toBeNull();
  });

  it('aperçu — son de consigne incompatible : pas de bouton de lecture, message affiché, fichier non chargé', async () => {
    const screen: screenTypeModel = {
      name: 'Consigne', type: 'instruction',
      values: [true, 10, true, 'Son', 'consigne.m4a', undefined, false, 1, 'TestEval/consigne.m4a'],
    };
    mediaSpy.resolve.mockClear();
    const el = showScreen(screen);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(mediaSpy.resolve).not.toHaveBeenCalled();
    expect(component.instructionPreviewUrl).toBe('');
    expect(component.isUnsupportedInstructionMedia()).toBe(true);
    expect(el.querySelector('.instruction-preview')?.textContent).toContain('il n\'est pas lu dans l\'aperçu');
    expect(el.querySelector('.instruction-preview button')).toBeNull();
  });

  it('aperçu — son de consigne accepté → pas considéré comme incompatible', () => {
    component.selectedScreen = {
      name: 'Consigne', type: 'instruction',
      values: [true, 10, true, 'Son', 'consigne.mp3', undefined, false, 1, 'TestEval/consigne.mp3'],
    };
    expect(component.isUnsupportedInstructionMedia()).toBe(false);
  });

  // ─── Navigation ───────────────────────────────────────────────────────────

  it('backToSetupEval → sauvegarde puis /setup-eval', () => {
    component.backToSetupEval();
    expect(saveServiceSpy.saveDataAuto).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/setup-eval']);
  });

  it('goToDownloadEval → sauvegarde puis /download-eval', () => {
    component.goToDownloadEval();
    expect(saveServiceSpy.saveDataAuto).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/download-eval']);
  });

  // ─── Accessibilité ────────────────────────────────────────────────────────

  it('chaque bouton d\'action d\'un écran a un nom accessible explicite', () => {
    component.listScreens = [stimuliScreen('Grille')];
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.screen-item__actions button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(5);
    buttons.forEach(button => expect(button.getAttribute('aria-label')).toContain('Grille'));
  });
});
