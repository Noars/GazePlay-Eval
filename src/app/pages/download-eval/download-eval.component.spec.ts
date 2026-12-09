import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {DownloadEvalComponent} from './download-eval.component';
import {SaveService} from '../../services/save/save.service';
import {DownloadService, MediaReadError} from '../../services/download/download.service';
import {FlashService} from '../../services/flash-message/flash.service';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import type {Mocked} from 'vitest';
import {createSpyObj} from '../../testing/spy-obj';

describe('DownloadEvalComponent', () => {
  let component: DownloadEvalComponent;
  let fixture: ComponentFixture<DownloadEvalComponent>;
  let downloadSpy: Mocked<DownloadService>;
  let saveSpy: Mocked<SaveService>;
  let routerSpy: Mocked<Router>;
  let flashSpy: Mocked<FlashService>;
  let confirmSpy: Mocked<ConfirmService>;

  function stimuliScreen(cells: Record<number, any>, values: Record<number, any> = {}) {
    const v: any[] = [1, 1, false, 10, 1, 'Tout', 1, false, false, false, '', undefined, cells, ''];
    Object.entries(values).forEach(([i, value]) => v[Number(i)] = value);
    return {name: 'Grille', type: 'stimuli', values: v} as any;
  }

  beforeEach(async () => {
    downloadSpy = createSpyObj('DownloadService', ['generateEvalZip', 'generateSlotZipOrThrow']);
    saveSpy = createSpyObj('SaveService', ['getEvalName']);
    saveSpy.dataAuto = {
      nomEval: 'Couleurs', format: 'Csv&Xlsx', infoParticipant: ['Nom', ' '],
      globalParamsTransitionScreen: [], globalParamsInstructionScreen: [], globalParamsStimuliScreen: [],
      listScreens: [], step: 4,
    };
    saveSpy.getEvalName.mockReturnValue('Couleurs');
    routerSpy = createSpyObj('Router', ['navigate']);
    flashSpy = createSpyObj('FlashService', ['show']);
    confirmSpy = createSpyObj('ConfirmService', ['confirm']);
    confirmSpy.confirm.mockReturnValue(Promise.resolve(true));

    downloadSpy.generateEvalZip.mockReturnValue(Promise.resolve());
    downloadSpy.generateSlotZipOrThrow.mockReturnValue(Promise.resolve());
    routerSpy.navigate.mockReturnValue(Promise.resolve(true));

    await TestBed.configureTestingModule({
      imports: [DownloadEvalComponent],
      providers: [
        {provide: DownloadService, useValue: downloadSpy},
        {provide: SaveService, useValue: saveSpy},
        {provide: Router, useValue: routerSpy},
        {provide: FlashService, useValue: flashSpy},
        {provide: ConfirmService, useValue: confirmSpy},
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DownloadEvalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('devrait être créé', () => {
    expect(component).toBeTruthy();
  });

  it('récapitulatif → nom, format lisible et champs participant non vides', () => {
    expect(component.evalName).toBe('Couleurs');
    expect(component.format).toBe('CSV et XLSX');
    expect(component.participantFields).toStrictEqual(['Nom']);
  });

  it('goDownload → generateSlotZipOrThrow avec createdAt et version, puis message de succès', async () => {
    await component.goDownload();
    expect(downloadSpy.generateSlotZipOrThrow).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({nomEval: 'Couleurs', createdAt: expect.any(String), version: 1})
    );
    expect(flashSpy.show).toHaveBeenCalledWith('success', expect.any(String));
    expect(component.busy).toBeNull();
  });

  it('goDownload — échec → message d\'erreur général et boutons réactivés', async () => {
    downloadSpy.generateSlotZipOrThrow.mockReturnValue(Promise.reject(new Error('quota')));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await component.goDownload();
    expect(flashSpy.show).toHaveBeenCalledWith('error', 'Le téléchargement du fichier .gpSave a échoué.');
    expect(component.busy).toBeNull();
  });

  it('goDownload — média illisible → message qui nomme le fichier et l\'écran', async () => {
    const error = new MediaReadError('miaou.mp3', new Error('AbortError'));
    error.screenNumber = 3;
    error.screenName = 'Grille';
    downloadSpy.generateSlotZipOrThrow.mockReturnValue(Promise.reject(error));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await component.goDownload();

    expect(flashSpy.show).toHaveBeenCalledWith('error',
      'Le téléchargement du fichier .gpSave a échoué : le fichier « miaou.mp3 » de l\'écran « Grille » n\'a pas pu être lu. Choisissez-le à nouveau dans cet écran, puis réessayez.');
  });

  it('goExport — média illisible d\'un écran sans nom → message avec le numéro de l\'écran', async () => {
    const error = new MediaReadError('chat.png', new Error('AbortError'));
    error.screenNumber = 2;
    error.screenName = '';
    downloadSpy.generateEvalZip.mockReturnValue(Promise.reject(error));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await component.goExport();

    expect(flashSpy.show).toHaveBeenCalledWith('error',
      'L\'export a échoué : le fichier « chat.png » de l\'écran « Écran 2 » n\'a pas pu être lu. Choisissez-le à nouveau dans cet écran, puis réessayez.');
    expect(component.busy).toBeNull();
  });

  it('goExport → generateEvalZip avec le SaveService', async () => {
    await component.goExport();
    expect(downloadSpy.generateEvalZip).toHaveBeenCalledExactlyOnceWith(saveSpy as any);
    expect(flashSpy.show).toHaveBeenCalledWith('success', expect.any(String));
  });

  it('goExport — erreur → message d\'erreur et boutons réactivés', async () => {
    downloadSpy.generateEvalZip.mockReturnValue(Promise.reject(new Error('média manquant')));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await component.goExport();
    expect(flashSpy.show).toHaveBeenCalledWith('error', expect.any(String));
    expect(component.busy).toBeNull();
  });

  it('goExport — un export déjà en cours → second clic ignoré', async () => {
    let resolveExport!: () => void;
    downloadSpy.generateEvalZip.mockReturnValue(new Promise<void>(resolve => resolveExport = resolve));

    const first = component.goExport();
    await component.goExport();
    expect(downloadSpy.generateEvalZip).toHaveBeenCalledTimes(1);

    resolveExport();
    await first;
  });

  // ─── Médias incompatibles ───────────────────────────────────────────────────

  function withUnsupportedImage(): void {
    saveSpy.dataAuto.listScreens = [stimuliScreen({0: {imageName: 'papillon.svg', soundName: '', hidden: false}})];
    component.ngOnInit();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  it('média incompatible → fichiers listés en avertissement, boutons .zip et .gpSave disponibles', () => {
    withUnsupportedImage();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#export-unsupported')?.textContent).toContain('« Grille » : papillon.svg');
    expect(el.querySelector('#export-unsupported')?.classList).toContain('gp-callout--warning');
    const exportButton = el.querySelector<HTMLButtonElement>('.gp-btn--primary.gp-btn--block')!;
    const backupButton = el.querySelector<HTMLButtonElement>('.gp-btn--secondary.gp-btn--block')!;
    expect(exportButton.disabled).toBe(false);
    expect(exportButton.getAttribute('aria-describedby')).toBe('export-unsupported');
    expect(backupButton.disabled).toBe(false);
    expect(el.querySelector('.gp-callout--success')).toBeNull();
  });

  it('média incompatible → export .zip après confirmation, fichiers cités dans la question', async () => {
    withUnsupportedImage();

    await component.goExport();

    expect(confirmSpy.confirm).toHaveBeenCalledTimes(1);
    const data = confirmSpy.confirm.mock.calls[0][0];
    expect(data.tone).toBe('warning');
    expect((data.message as string[]).join(' ')).toContain('papillon.svg');
    expect(downloadSpy.generateEvalZip).toHaveBeenCalledTimes(1);
  });

  it('média incompatible → confirmation refusée : aucun export, boutons réactivés', async () => {
    withUnsupportedImage();
    confirmSpy.confirm.mockReturnValue(Promise.resolve(false));

    await component.goExport();

    expect(downloadSpy.generateEvalZip).not.toHaveBeenCalled();
    expect(component.busy).toBeNull();
  });

  it('média incompatible → double clic : une seule fenêtre de confirmation', async () => {
    withUnsupportedImage();
    let answer!: (value: boolean) => void;
    confirmSpy.confirm.mockReturnValue(new Promise<boolean>(resolve => answer = resolve));

    const first = component.goExport();
    await component.goExport();
    answer(true);
    await first;

    expect(confirmSpy.confirm).toHaveBeenCalledTimes(1);
    expect(downloadSpy.generateEvalZip).toHaveBeenCalledTimes(1);
  });

  it('média incompatible → le .gpSave se télécharge sans confirmation', async () => {
    withUnsupportedImage();

    await component.goDownload();

    expect(confirmSpy.confirm).not.toHaveBeenCalled();
    expect(downloadSpy.generateSlotZipOrThrow).toHaveBeenCalledTimes(1);
  });

  it('sans média incompatible → export .zip direct, sans confirmation', async () => {
    await component.goExport();

    expect(confirmSpy.confirm).not.toHaveBeenCalled();
    expect(downloadSpy.generateEvalZip).toHaveBeenCalledTimes(1);
  });

  it('écran sans nom → le fichier incompatible est rattaché au numéro de l\'écran', () => {
    expect(component.unsupportedLabel({screenIndex: 2, screenName: '', type: 'image', fileName: 'a.svg'}))
      .toBe('« Écran 3 » : a.svg');
  });

  it('backToCreateEval → navigue vers /create-eval', () => {
    component.backToCreateEval();
    expect(routerSpy.navigate).toHaveBeenCalledExactlyOnceWith(['/create-eval']);
  });

  // ─── Vérifications avant export ─────────────────────────────────────────────

  it('computeChecks — aucune écran → avertissement', () => {
    expect(component.computeChecks([]).map(c => c.message)).toContain('L\'évaluation ne contient aucun écran.');
  });

  it('computeChecks — instruction avec média activé mais sans fichier → avertissement', () => {
    const checks = component.computeChecks([
      {name: 'Consigne', type: 'instruction', values: [true, 1, true, 'Image', '', undefined, false, 1, '']} as any,
    ]);
    expect(checks.length).toBe(1);
    expect(checks[0].message).toContain('Consigne');
  });

  it('computeChecks — grille sans aucun média, son activé sans fichier → deux avertissements', () => {
    const checks = component.computeChecks([
      stimuliScreen({0: {imageName: '', soundName: '', hidden: false}}, {9: true}),
    ]);
    expect(checks.length).toBe(2);
  });

  it('computeChecks — aucune case affichée → avertissement dédié', () => {
    const checks = component.computeChecks([
      stimuliScreen({0: {imageName: '', soundName: '', visible: false}}),
    ]);
    expect(checks.map(check => check.message)).toStrictEqual(['« Grille » : aucune case n\'est affichée.']);
  });

  it('computeChecks — cases vides affichées → avertissement « aucune image ni son »', () => {
    const checks = component.computeChecks([
      stimuliScreen({0: {imageName: '', soundName: '', visible: true}}),
    ]);
    expect(checks.map(check => check.message)).toStrictEqual(['« Grille » : aucune case affichée ne contient d\'image ou de son.']);
  });

  it('computeChecks — médias seulement dans des cases masquées → avertissement « aucune image ni son »', () => {
    const checks = component.computeChecks([
      stimuliScreen({0: {imageName: 'chat.png', soundName: '', visible: false}, 1: {imageName: '', soundName: '', visible: true}}, {1: 2}),
    ]);
    expect(checks.map(check => check.message)).toStrictEqual(['« Grille » : aucune case affichée ne contient d\'image ou de son.']);
  });

  it('computeChecks — cases vides affichées à côté d\'images → avertissement avec leur nombre (sans bloquer)', () => {
    const checks = component.computeChecks([
      stimuliScreen({
        0: {imageName: 'chat.png', soundName: '', visible: true},
        1: {imageName: '', soundName: '', visible: true},
        2: {imageName: '', soundName: '', visible: false},
        3: {imageName: '', soundName: '', visible: false, emptySlot: true},
      }, {0: 2, 1: 2}),
    ]);
    expect(checks.map(check => check.message))
      .toStrictEqual(['« Grille » : 1 case(s) affichée(s) sans image ni son, que le participant pourra sélectionner.']);
    expect(checks[0].level).toBe('warning');
  });

  it('computeChecks — écrans complets → aucune remarque', () => {
    const checks = component.computeChecks([
      stimuliScreen({0: {imageName: 'chat.png', soundName: '', hidden: false}}),
      {name: 'Pause', type: 'transition', values: [true, 2, false, false, 0]} as any,
    ]);
    expect(checks).toStrictEqual([]);
  });

  it('screenCounts → compte les écrans par type', () => {
    saveSpy.dataAuto.listScreens = [
      stimuliScreen({}),
      {name: 'Pause', type: 'transition', values: []} as any,
      {name: 'Consigne', type: 'instruction', values: []} as any,
    ];
    expect(component.screenCounts).toStrictEqual({transition: 1, instruction: 1, stimuli: 1, total: 3});
  });
});
