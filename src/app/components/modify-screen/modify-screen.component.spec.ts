import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModifyScreenComponent } from './modify-screen.component';
import { UpdateScreensService } from '../../services/updateScreens/update-screens.service';
import { SaveService } from '../../services/save/save.service';
import { AutoSaveService } from '../../services/auto-save/auto-save.service';
import { IndexedDBService } from '../../services/indexedDB/indexed-db.service';
import { FlashService } from '../../services/flash-message/flash.service';
import { ConfigStimuliComponent } from '../config-stimuli/config-stimuli.component';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MediaCleanupService } from '../../core/media/media-cleanup.service';
import { emptyReferences } from '../../core/media/media-references';
import { MediaValidationService } from '../../core/media/media-validation.service';
import { ConfirmService } from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import type { Mocked } from 'vitest';
import { createSpyObj } from '../../testing/spy-obj';
import { emptySlotCell, isEmptySlot } from '../../shared/stimuli-cells';

@Component({ selector: 'app-config-stimuli', template: '', standalone: true })
class ConfigStimuliStubComponent {
  @Input() data: unknown;
  @Output() closed = new EventEmitter<void>();
  @Output() mediaReleased = new EventEmitter<{ref: string, type: string}>();
}

describe('ModifyScreenComponent', () => {
  let component: ModifyScreenComponent;
  let fixture: ComponentFixture<ModifyScreenComponent>;
  let updateScreenSpy: Mocked<UpdateScreensService>;
  let saveSpy: Mocked<SaveService>;
  let autoSaveSpy: Mocked<AutoSaveService>;
  let idbSpy: Mocked<IndexedDBService>;
  let flashSpy: Mocked<FlashService>;
  let cleanupSpy: Mocked<MediaCleanupService>;
  let confirmSpy: Mocked<ConfirmService>;
  let validationSpy: Mocked<MediaValidationService>;

  function makeTransition(): any {
    return { name: 'TS', type: 'transition', values: [false, 0, false, false, 0] };
  }

  function makeInstruction(typeFile = 'Image', fileName = '', fileId = ''): any {
    return {
      name: 'IS', type: 'instruction',
      values: [false, 10, false, typeFile, fileName, undefined, false, 1, fileId]
    };
  }

  function makeStimuli(soundName = '', soundId = ''): any {
    return {
      name: 'SS', type: 'stimuli',
      values: [
        1, 1, false, 10, 1, 'Tout', 1, false, false, false,
        soundName, undefined,
        { 0: { imageId: '', imageName: '', imageFile: undefined, soundId: '', soundName: '', soundFile: undefined, goodAnswer: false } },
        soundId
      ]
    };
  }

  beforeEach(async () => {
    updateScreenSpy = createSpyObj('UpdateScreensService', [
      'updateTransitionScreen', 'updateInstructionScreen', 'updateStimuliScreen'
    ]);
    saveSpy = createSpyObj('SaveService', ['getEvalName'], {
      dataAuto: {
        globalParamsTransitionScreen: [false, 0, false, false, 0],
        globalParamsInstructionScreen: [false, 1, false, 'Image', false, 1],
        globalParamsStimuliScreen: [1, 1, false, 10, 1, 1, false, false]
      }
    });
    autoSaveSpy = createSpyObj('AutoSaveService', ['autoSave']);
    idbSpy = createSpyObj('IndexedDBService', [
      'getFile', 'addFile', 'updateFile', 'deleteFile', 'getAllFiles', 'incrementRef', 'releaseFile'
    ]);
    flashSpy = createSpyObj('FlashService', ['show']);
    cleanupSpy = createSpyObj('MediaCleanupService', ['collectAllReferences']);
    cleanupSpy.collectAllReferences.mockImplementation(() => emptyReferences());
    confirmSpy = createSpyObj('ConfirmService', ['confirm']);
    confirmSpy.confirm.mockReturnValue(Promise.resolve(true));
    validationSpy = createSpyObj('MediaValidationService', ['rejectionMessage']);
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve(null));

    saveSpy.getEvalName.mockReturnValue('TestProject');
    idbSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbSpy.addFile.mockReturnValue(Promise.resolve());
    idbSpy.updateFile.mockReturnValue(Promise.resolve());
    idbSpy.deleteFile.mockReturnValue(Promise.resolve());
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([]));
    idbSpy.incrementRef.mockReturnValue(Promise.resolve());
    idbSpy.releaseFile.mockReturnValue(Promise.resolve());

    updateScreenSpy.updateTransitionScreen.mockImplementation((s: any, name: string) => { s.name = name; return s; });
    updateScreenSpy.updateInstructionScreen.mockImplementation((s: any, name: string) => { s.name = name; return s; });
    updateScreenSpy.updateStimuliScreen.mockImplementation((s: any, name: string) => { s.name = name; return s; });

    await TestBed.configureTestingModule({
      imports: [ModifyScreenComponent],
      providers: [
        { provide: UpdateScreensService, useValue: updateScreenSpy },
        { provide: SaveService, useValue: saveSpy },
        { provide: AutoSaveService, useValue: autoSaveSpy },
        { provide: IndexedDBService, useValue: idbSpy },
        { provide: FlashService, useValue: flashSpy },
        { provide: MediaCleanupService, useValue: cleanupSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: MediaValidationService, useValue: validationSpy }
      ]
    })
    .overrideComponent(ModifyScreenComponent, {
      remove: { imports: [ConfigStimuliComponent] },
      add: { imports: [ConfigStimuliStubComponent] }
    })
    .compileComponents();

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  function createComponent(screen: any): void {
    fixture = TestBed.createComponent(ModifyScreenComponent);
    component = fixture.componentInstance;
    component.screenToModify = screen;
    fixture.detectChanges();
  }

  // ─── Création ─────────────────────────────────────────────────────────────────

  it('devrait être créé', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('ngOnInit — actualTypeScreen est initialisé sur le type de l\'écran', async () => {
    createComponent(makeInstruction());
    await fixture.whenStable();
    expect(component.actualTypeScreen).toBe('instruction');
  });

  it('ngOnInit — écran transition → haveInstructionFile et haveStimuliSoundFile restent false', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();
    expect(component.haveInstructionFile).toBe(false);
    expect(component.haveStimuliSoundFile).toBe(false);
  });

  it('ngOnInit — instruction type Texte → textToRead défini et haveInstructionFile false', async () => {
    createComponent(makeInstruction('Texte', 'Bonjour'));
    await fixture.whenStable();
    expect(component.textToRead).toBe('Bonjour');
    expect(component.haveInstructionFile).toBe(false);
  });

  it('ngOnInit — instruction avec image trouvée dans IDB → haveInstructionFile true', async () => {
    const mockFile = new File(['img'], 'photo.png', { type: 'image/png' });
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: mockFile, type: 'image', lastEdit: new Date()
    } as any));

    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    expect(component.haveInstructionFile).toBe(true);
    expect(component.nameFile).toBe('photo.png');
  });

  it('ngOnInit — stimuli avec son trouvé dans IDB → haveStimuliSoundFile true', async () => {
    const mockFile = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: mockFile, type: 'sound', lastEdit: new Date()
    } as any));

    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    expect(component.haveStimuliSoundFile).toBe(true);
  });

  it('ngOnInit — IDB retourne mauvais type pour image → haveInstructionFile false', async () => {
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: new File([''], 'photo.png'), type: 'sound', lastEdit: new Date()
    } as any));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([]));

    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    expect(component.haveInstructionFile).toBe(false);
  });

  it('ngOnInit — IDB retourne Blob (pas File) pour image → crée File → haveInstructionFile true', async () => {
    const blob = new Blob(['img'], { type: 'image/png' });
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: blob, type: 'image', lastEdit: new Date()
    } as any));

    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    expect(component.haveInstructionFile).toBe(true);
  });

  it('ngOnInit — image fallback getAllFiles avec File → haveInstructionFile true', async () => {
    const mockFile = new File(['img'], 'photo.png', { type: 'image/png' });
    idbSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([
      { id: 'TestProject/photo.png', file: mockFile, type: 'image', lastEdit: new Date() }
    ] as any));

    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    expect(component.haveInstructionFile).toBe(true);
  });

  it('ngOnInit — image fallback getAllFiles avec Blob (pas File) → crée File → true', async () => {
    const blob = new Blob(['img'], { type: 'image/png' });
    idbSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([
      { id: 'TestProject/photo.png', file: blob, type: 'image', lastEdit: new Date() }
    ] as any));

    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    expect(component.haveInstructionFile).toBe(true);
  });

  it('ngOnInit — son stimuli fallback getAllFiles avec File → haveStimuliSoundFile true', async () => {
    const mockFile = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    idbSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([
      { id: 'TestProject/son.mp3', file: mockFile, type: 'sound', lastEdit: new Date() }
    ] as any));

    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    expect(component.haveStimuliSoundFile).toBe(true);
  });

  it('ngOnInit — son stimuli fallback getAllFiles avec Blob (pas File) → true', async () => {
    const blob = new Blob(['snd'], { type: 'audio/mp3' });
    idbSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([
      { id: 'TestProject/son.mp3', file: blob, type: 'sound', lastEdit: new Date() }
    ] as any));

    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    expect(component.haveStimuliSoundFile).toBe(true);
  });

  it('ngOnInit — son stimuli IDB mauvais type → fallback vide → false', async () => {
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: new File([''], 'son.mp3'), type: 'image', lastEdit: new Date()
    } as any));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([]));

    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    expect(component.haveStimuliSoundFile).toBe(false);
  });

  // ─── changeTypeScreen ─────────────────────────────────────────────────────────

  it('changeTypeScreen → transition — appelle updateTransitionScreen et met à jour screenToModify', async () => {
    createComponent(makeInstruction());
    await fixture.whenStable();

    component.changeTypeScreen('transition');

    expect(updateScreenSpy.updateTransitionScreen).toHaveBeenCalled();
    expect(component.screenToModify.type).toBe('transition');
    expect(component.actualTypeScreen).toBe('transition');
  });

  it('changeTypeScreen → instruction — appelle updateInstructionScreen', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    component.changeTypeScreen('instruction');

    expect(updateScreenSpy.updateInstructionScreen).toHaveBeenCalled();
    expect(component.actualTypeScreen).toBe('instruction');
  });

  it('changeTypeScreen → stimuli — appelle updateStimuliScreen', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    component.changeTypeScreen('stimuli');

    expect(updateScreenSpy.updateStimuliScreen).toHaveBeenCalled();
    expect(component.actualTypeScreen).toBe('stimuli');
  });

  it('changeTypeScreen → valeur inconnue — actualTypeScreen mis à jour mais aucun service appelé', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    component.changeTypeScreen('inconnu');

    expect(component.actualTypeScreen).toBe('inconnu');
    expect(updateScreenSpy.updateTransitionScreen).not.toHaveBeenCalled();
  });

  // ─── changeTypeFile ───────────────────────────────────────────────────────────

  it('changeTypeFile — écran instruction → met à jour typeFile et réinitialise le fichier', async () => {
    createComponent(makeInstruction('Image', 'old.png', 'TestProject/old.png'));
    await fixture.whenStable();

    component.changeTypeFile('Video');

    expect(component.typeFile).toBe('Video');
    expect(component.screenToModify.values[3]).toBe('Video');
    expect(component.screenToModify.values[4]).toBe('');
    expect(component.screenToModify.values[5]).toBeUndefined();
    expect(component.haveInstructionFile).toBe(false);
  });

  it('changeTypeFile — écran transition → ne fait rien', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    component.changeTypeFile('Video');

    expect(component.typeFile).toBe('');
  });

  // ─── getInstructionFile ───────────────────────────────────────────────────────

  it('getInstructionFile — image sélectionnée → addFile + mise à jour des valeurs + haveInstructionFile true', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();
    const copy = new File(['img'], 'photo.png', { type: 'image/png' });
    idbSpy.getFile.mockImplementation((id: string) => id === 'TestProject/photo.png'
      ? Promise.resolve({ id, file: copy, type: 'image', lastEdit: new Date(), refCount: 1 })
      : Promise.reject(new Error('introuvable')));

    const file = new File(['img'], 'photo.png', { type: 'image/png' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getInstructionFile(event);

    expect(idbSpy.addFile).toHaveBeenCalledWith('TestProject/photo.png', file, 'image');
    expect(component.screenToModify.values[4]).toBe('photo.png');
    // Copie gardée par le navigateur, et non le fichier choisi (lien vers le disque).
    expect(component.screenToModify.values[5]).toBe(copy);
    expect(component.screenToModify.values[8]).toBe('TestProject/photo.png');
    expect(component.haveInstructionFile).toBe(true);
    expect(component.nameFile).toBe('photo.png');
  });

  it('getInstructionFile — video sélectionnée → addFile avec type video', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();

    const file = new File(['vid'], 'video.mp4', { type: 'video/mp4' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getInstructionFile(event);

    expect(idbSpy.addFile).toHaveBeenCalledWith('TestProject/video.mp4', file, 'video');
  });

  it('getInstructionFile — son sélectionné → addFile avec type sound', async () => {
    createComponent(makeInstruction('Son'));
    await fixture.whenStable();

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getInstructionFile(event);

    expect(idbSpy.addFile).toHaveBeenCalledWith('TestProject/son.mp3', file, 'sound');
  });

  it('getInstructionFile — même nom et même contenu déjà présents → incrementRef', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();
    idbSpy.addFile.mockReturnValue(Promise.reject(new Error('exists')));
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: new File(['img'], 'photo.png'), type: 'image', lastEdit: new Date(), refCount: 1 }));

    const file = new File(['img'], 'photo.png', { type: 'image/png' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getInstructionFile(event);

    expect(idbSpy.incrementRef).toHaveBeenCalledWith('TestProject/photo.png');
    expect(idbSpy.updateFile).not.toHaveBeenCalled();
  });

  it('getInstructionFile — aucun fichier sélectionné → haveInstructionFile false, rien ajouté', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();

    const event = { target: { files: [] } } as unknown as Event;
    await component.getInstructionFile(event);

    expect(idbSpy.addFile).not.toHaveBeenCalled();
    expect(component.haveInstructionFile).toBe(false);
  });

  it('getInstructionFile — type écran non instruction → rien ne se passe', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    const file = new File(['img'], 'photo.png', { type: 'image/png' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getInstructionFile(event);

    expect(idbSpy.addFile).not.toHaveBeenCalled();
  });

  it('getInstructionFile — fichier refusé → message, rien d\'enregistré, média actuel conservé', async () => {
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve('refusé'));
    createComponent(makeInstruction('Video', 'avant.mp4', 'TestProject/avant.mp4'));
    await fixture.whenStable();

    await component.getInstructionFile(new File(['x'], 'film.webm'));

    expect(validationSpy.rejectionMessage).toHaveBeenCalledWith(expect.any(File), 'video');
    expect(flashSpy.show).toHaveBeenCalledExactlyOnceWith('error', 'refusé');
    expect(idbSpy.addFile).not.toHaveBeenCalled();
    expect(component.screenToModify.values[4]).toBe('avant.mp4');
  });

  it('instruction — sélecteur limité au type de média, média incompatible signalé', async () => {
    const screen = makeInstruction('Video', 'film.webm', 'TestProject/film.webm');
    screen.values[2] = true;
    createComponent(screen);
    await fixture.whenStable();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('input[type="file"]')?.getAttribute('accept')).toBe('.mp4,.m4v');
    expect(el.querySelector('.gp-callout--warning')?.textContent).toContain('film.webm');
  });

  // ─── getStimuliSoundFile ──────────────────────────────────────────────────────

  it('getStimuliSoundFile — fichier refusé → message, rien d\'enregistré, son actuel conservé', async () => {
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve('refusé'));
    createComponent(makeStimuli('avant.mp3', 'TestProject/avant.mp3'));
    await fixture.whenStable();

    await component.getStimuliSoundFile(new File(['x'], 'son.ogg'));

    expect(validationSpy.rejectionMessage).toHaveBeenCalledWith(expect.any(File), 'sound');
    expect(flashSpy.show).toHaveBeenCalledExactlyOnceWith('error', 'refusé');
    expect(idbSpy.addFile).not.toHaveBeenCalled();
    expect(component.screenToModify.values[10]).toBe('avant.mp3');
  });

  it('son de l\'écran — sélecteur limité aux formats acceptés, son incompatible signalé', async () => {
    const screen = makeStimuli('son.ogg', 'TestProject/son.ogg');
    screen.values[9] = true;
    createComponent(screen);
    await fixture.whenStable();
    component.toggleSetting('sound');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('input[type="file"]')?.getAttribute('accept')).toBe('.mp3,.wav,.aif,.aiff');
    expect(el.querySelector('.gp-callout--warning')?.textContent).toContain('son.ogg');
  });

  it('getStimuliSoundFile — son sélectionné → addFile + valeurs mises à jour + haveStimuliSoundFile true', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    const copy = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    idbSpy.getFile.mockImplementation((id: string) => id === 'TestProject/son.mp3'
      ? Promise.resolve({ id, file: copy, type: 'sound', lastEdit: new Date(), refCount: 1 })
      : Promise.reject(new Error('introuvable')));

    await component.getStimuliSoundFile(event);

    expect(idbSpy.addFile).toHaveBeenCalledWith('TestProject/son.mp3', file, 'sound');
    expect(component.screenToModify.values[10]).toBe('son.mp3');
    // Copie gardée par le navigateur, et non le fichier choisi (lien vers le disque).
    expect(component.screenToModify.values[11]).toBe(copy);
    expect(component.screenToModify.values[13]).toBe('TestProject/son.mp3');
    expect(component.haveStimuliSoundFile).toBe(true);
    expect(component.typeFile).toBe('Son');
    expect(component.nameFile).toBe('son.mp3');
  });

  it('getStimuliSoundFile — même nom et même contenu déjà présents → incrementRef', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    idbSpy.addFile.mockReturnValue(Promise.reject(new Error('exists')));
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: new File(['snd'], 'son.mp3'), type: 'sound', lastEdit: new Date(), refCount: 1 }));

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getStimuliSoundFile(event);

    expect(idbSpy.incrementRef).toHaveBeenCalledWith('TestProject/son.mp3');
    expect(idbSpy.updateFile).not.toHaveBeenCalled();
  });

  it('getStimuliSoundFile — même nom mais autre contenu déjà présent → enregistré sous « son-1.mp3 »', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    idbSpy.addFile.mockImplementation((id: string) => id === 'TestProject/son.mp3'
      ? Promise.reject(new Error('exists')) : Promise.resolve());
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve(id === 'TestProject/son.mp3'
      ? { id, file: new File(['ancien'], 'son.mp3'), type: 'sound' as const, lastEdit: new Date(), refCount: 1 }
      : { id, file: new File(['nouveau'], 'son-1.mp3'), type: 'sound' as const, lastEdit: new Date(), refCount: 1 }));

    await component.getStimuliSoundFile(new File(['nouveau'], 'son.mp3', { type: 'audio/mpeg' }));

    expect(idbSpy.incrementRef).not.toHaveBeenCalled();
    expect(component.screenToModify.values[10]).toBe('son-1.mp3');
    expect(component.screenToModify.values[13]).toBe('TestProject/son-1.mp3');
    expect(component.nameFile).toBe('son-1.mp3');
  });

  it('getStimuliSoundFile — aucun fichier → haveStimuliSoundFile false, rien ajouté', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    const event = { target: { files: [] } } as unknown as Event;
    await component.getStimuliSoundFile(event);

    expect(idbSpy.addFile).not.toHaveBeenCalled();
    expect(component.haveStimuliSoundFile).toBe(false);
  });

  it('getStimuliSoundFile — type écran non stimuli → rien ne se passe', async () => {
    createComponent(makeInstruction());
    await fixture.whenStable();

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mp3' });
    const event = { target: { files: [file], value: '' } } as unknown as Event;

    await component.getStimuliSoundFile(event);

    expect(idbSpy.addFile).not.toHaveBeenCalled();
  });

  // ─── deleteImageInstruction ───────────────────────────────────────────────────

  it('deleteImageInstruction → réinitialise les valeurs image et appelle autoSave', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    await component.deleteImageInstruction();

    expect(component.screenToModify.values[4]).toBe('');
    expect(component.screenToModify.values[5]).toBeUndefined();
    expect(component.screenToModify.values[8]).toBe('');
    expect(component.haveInstructionFile).toBe(false);
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('instruction');
  });

  it('deleteImageInstruction → média libéré à la sortie de l\'éditeur seulement', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: new File([''], 'photo.png'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    await component.deleteImageInstruction();

    // La libération est différée : rien n'est supprimé tant que l'éditeur est ouvert.
    expect(idbSpy.releaseFile).not.toHaveBeenCalled();
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();

    await component.commitMediaJournal();
    // Dernière référence et média plus utilisé ailleurs → supprimé à la sortie.
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/photo.png');
  });

  // ─── deleteSoundInstruction ───────────────────────────────────────────────────

  it('deleteSoundInstruction → réinitialise les valeurs son instruction et appelle autoSave', async () => {
    createComponent(makeInstruction('Son', 'son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    await component.deleteSoundInstruction();

    expect(component.screenToModify.values[4]).toBe('');
    expect(component.screenToModify.values[5]).toBeUndefined();
    expect(component.screenToModify.values[8]).toBe('');
    expect(component.haveInstructionFile).toBe(false);
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('instruction');
  });

  // ─── deleteSoundStimuli ───────────────────────────────────────────────────────

  it('deleteSoundStimuli → réinitialise les valeurs son stimuli et appelle autoSave', async () => {
    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();

    await component.deleteSoundStimuli();

    expect(component.screenToModify.values[10]).toBe('');
    expect(component.screenToModify.values[11]).toBeUndefined();
    expect(component.screenToModify.values[13]).toBe('');
    expect(component.haveStimuliSoundFile).toBe(false);
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  it('deleteSoundStimuli → son libéré à la sortie de l\'éditeur seulement', async () => {
    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: new File([''], 'son.mp3'), type: 'sound', lastEdit: new Date(), refCount: 1
    } as any));

    await component.deleteSoundStimuli();
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();

    await component.commitMediaJournal();
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/son.mp3');
  });

  // ─── getText ──────────────────────────────────────────────────────────────────

  it('getText — écran instruction → met à jour textToRead et values[4]', async () => {
    createComponent(makeInstruction('Texte'));
    await fixture.whenStable();

    component.getText('Bonjour le monde');

    expect(component.textToRead).toBe('Bonjour le monde');
    expect(component.screenToModify.values[4]).toBe('Bonjour le monde');
  });

  it('getText — écran transition → ne modifie pas textToRead', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    component.getText('Bonjour');

    expect(component.textToRead).toBe('');
  });

  // ─── playText ─────────────────────────────────────────────────────────────────

  it('playText — texte non vide → cancel puis speak appelés', async () => {
    createComponent(makeInstruction('Texte'));
    await fixture.whenStable();
    component.textToRead = 'Bonjour';

    const cancelSpy = vi.spyOn(window.speechSynthesis, 'cancel').mockImplementation(() => undefined);
    const speakSpy = vi.spyOn(window.speechSynthesis, 'speak').mockImplementation(() => undefined);

    component.playText();

    expect(cancelSpy).toHaveBeenCalled();
    expect(speakSpy).toHaveBeenCalled();
    const utterance = speakSpy.mock.lastCall![0] as SpeechSynthesisUtterance;
    expect(utterance.lang).toBe('fr-FR');
    expect(utterance.text).toBe('Bonjour');
  });

  it('playText — texte vide ou espaces → speak non appelé', async () => {
    createComponent(makeInstruction('Texte'));
    await fixture.whenStable();
    component.textToRead = '   ';

    const speakSpy = vi.spyOn(window.speechSynthesis, 'speak').mockImplementation(() => undefined);
    component.playText();

    expect(speakSpy).not.toHaveBeenCalled();
  });

  // ─── totalCells ───────────────────────────────────────────────────────────────

  it('totalCells — 1x1 → retourne tableau de 1 élément', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    expect(component.totalCells.length).toBe(1);
    expect(component.totalCells[0]).toBe(1);
  });

  it('totalCells — 2x3 → retourne tableau de 6 éléments', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    // Modifier les dimensions sans re-déclencher le rendu du template
    component.screenToModify.values[0] = 2;
    component.screenToModify.values[1] = 3;

    expect(component.totalCells.length).toBe(6);
    expect(component.totalCells[0]).toBe(1);
    expect(component.totalCells[5]).toBe(6);
  });

  // ─── checkStimuliCells ────────────────────────────────────────────────────────

  it('checkStimuliCells — 2x2 avec 1 cellule existante → ajoute 3 cellules manquantes', async () => {
    createComponent(makeStimuli());  // 1x1 pour éviter l'erreur de rendu
    await fixture.whenStable();

    // Changer les dimensions sans re-déclencher detectChanges
    component.screenToModify.values[0] = 2;
    component.screenToModify.values[1] = 2;
    component.checkStimuliCells();

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(4);
  });

  it('checkStimuliCells — 1x1 avec 3 cellules existantes → supprime les cellules en trop', async () => {
    const screen = makeStimuli();
    screen.values[0] = 1;
    screen.values[1] = 1;
    screen.values[12] = {
      0: { imageName: '', imageFile: undefined, soundName: '', soundFile: undefined, goodAnswer: false },
      1: { imageName: '', imageFile: undefined, soundName: '', soundFile: undefined, goodAnswer: false },
      2: { imageName: '', imageFile: undefined, soundName: '', soundFile: undefined, goodAnswer: false }
    };
    createComponent(screen);
    await fixture.whenStable();

    component.checkStimuliCells();

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(1);
    expect(component.screenToModify.values[12][0]).toBeDefined();
    expect(component.screenToModify.values[12][1]).toBeUndefined();
  });

  it('checkStimuliCells — 1x1 avec 1 cellule existante → aucun changement', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    component.checkStimuliCells();

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(1);
  });

  // ─── setGridSize (réglages lignes / colonnes) ─────────────────────────────────

  function makeFilledGrid(): any {
    const screen = makeStimuli();
    screen.values[0] = 2;
    screen.values[1] = 2;
    screen.values[12] = {
      0: { imageId: 'TestProject/a.png', imageName: 'a.png', soundName: '', goodAnswer: true, hidden: false },
      1: { imageId: 'TestProject/b.png', imageName: 'b.png', soundName: '', goodAnswer: false, hidden: false },
      2: { imageId: '', imageName: '', soundId: 'TestProject/c.mp3', soundName: 'c.mp3', goodAnswer: false, hidden: false },
      3: { imageId: 'TestProject/d.png', imageName: 'd.png', soundName: '', goodAnswer: false, hidden: false },
    };
    return screen;
  }

  it('setGridSize — champ vidé (null) : aucune case n\'est supprimée (régression)', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(0, null);

    expect(component.screenToModify.values[0]).toBeNull();
    expect(Object.keys(component.screenToModify.values[12]).length).toBe(4);
    expect(component.screenToModify.values[12][3].imageName).toBe('d.png');
  });

  it('setGridSize — valeur 0, négative ou décimale : cases conservées', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    for (const value of [0, -1, 1.5]) {
      component.setGridSize(1, value);
      expect(Object.keys(component.screenToModify.values[12]).length, String(value)).toBe(4);
    }
    expect(component.canUndo).toBe(false);
  });

  it('setGridSize — vider puis retaper la même valeur ne perd aucun contenu', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(0, null);
    component.setGridSize(0, 2);

    expect(component.screenToModify.values[12][0].imageName).toBe('a.png');
    expect(component.screenToModify.values[12][3].imageName).toBe('d.png');
  });

  it('setGridSize — réduction : cases retirées annulables, médias libérés seulement à la sortie', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], id), type: id.endsWith('.mp3') ? 'sound' : 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.setGridSize(0, 1);

    expect(component.screenToModify.values[0]).toBe(1);
    expect(Object.keys(component.screenToModify.values[12]).length).toBe(2);
    expect(component.canUndo).toBe(true);
    expect(component.announcement).toContain('2');
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();

    component.undo();

    expect(component.screenToModify.values[0]).toBe(2);
    expect(component.screenToModify.values[12][2].soundName).toBe('c.mp3');
    expect(component.screenToModify.values[12][3].imageName).toBe('d.png');

    // Après annulation, plus aucune libération en attente : rien n'est supprimé à la sortie.
    await component.commitMediaJournal();
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();
  });

  it('setGridSize — réduction confirmée en sortant : médias des cases retirées libérés', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], id), type: id.endsWith('.mp3') ? 'sound' : 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.setGridSize(0, 1);
    await component.commitMediaJournal();

    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/c.mp3');
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/d.png');
    expect(idbSpy.deleteFile).not.toHaveBeenCalledWith('TestProject/a.png');
  });

  it('setGridSize — agrandissement : cases ajoutées sans instantané d\'annulation', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(1, 3);

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(6);
    expect(component.canUndo).toBe(false);
  });

  /** Noms d'image des cases, ligne par ligne (vide pour une case sans image). */
  function imageGrid(): string[] {
    const cells = component.screenToModify.values[12];
    return Object.keys(cells).map(Number).sort((a, b) => a - b).map(i => cells[i].imageName ?? '');
  }

  it('setGridSize — 2×2 → 1 colonne : retire la colonne de droite (cases 2 et 4), la case 3 garde son image', async () => {
    createComponent(makeFilledGrid()); // a b / (son c) d
    await fixture.whenStable();

    component.setGridSize(1, 1);

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(2);
    expect(component.screenToModify.values[12][0].imageName).toBe('a.png');
    expect(component.screenToModify.values[12][1].soundName).toBe('c.mp3');
    expect(component.announcement).toContain('2');

    component.undo();
    expect(component.screenToModify.values[1]).toBe(2);
    expect(imageGrid()).toStrictEqual(['a.png', 'b.png', '', 'd.png']);
  });

  it('setGridSize — colonne de droite retirée : ses médias sont libérés à la sortie, pas ceux des autres', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], id), type: id.endsWith('.mp3') ? 'sound' : 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.setGridSize(1, 1);
    await component.commitMediaJournal();

    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/b.png');
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/d.png');
    expect(idbSpy.deleteFile).not.toHaveBeenCalledWith('TestProject/c.mp3');
    expect(idbSpy.deleteFile).not.toHaveBeenCalledWith('TestProject/a.png');
  });

  it('setGridSize — 2×2 → 3 colonnes : une colonne de cases vides affichées est ajoutée à droite', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(1, 3);

    expect(imageGrid()).toStrictEqual(['a.png', 'b.png', '', '', 'd.png', '']);
    expect(component.screenToModify.values[12][3].soundName).toBe('c.mp3');
    expect(component.screenToModify.values[12][2].visible).toBe(true);
    expect(component.screenToModify.values[12][5].visible).toBe(true);
  });

  it('setGridSize — colonnes vidées puis 3 tapé : les cases sont replacées depuis la grille 2×2', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(1, null);
    component.setGridSize(1, 3);

    expect(imageGrid()).toStrictEqual(['a.png', 'b.png', '', '', 'd.png', '']);
  });

  it('setGridSize — lignes vidées puis colonnes changées : cases replacées selon la grille 2×2', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(0, null);
    component.setGridSize(1, 1);
    component.setGridSize(0, 2);

    expect(component.screenToModify.values[12][0].imageName).toBe('a.png');
    expect(component.screenToModify.values[12][1].soundName).toBe('c.mp3');
    expect(Object.keys(component.screenToModify.values[12]).length).toBe(2);
  });

  it('setGridSize — la case ouverte suit sa place ; si sa colonne est retirée, le panneau se ferme', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);

    component.openStimuliData(3); // d.png, 2e ligne, 2e colonne
    component.setGridSize(1, 3);
    expect(component.activeCellIndex).toBe(4);
    expect(component.dataStimuli.screen[component.dataStimuli.cell].imageName).toBe('d.png');

    component.setGridSize(1, 1);
    expect(component.activeCellIndex).toBeNull();
    expect(component.stimuliOffcanvasReady).toBe(false);
  });

  it('setGridSize — retirer une ligne retire toujours la dernière ligne', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();

    component.setGridSize(0, 1);

    expect(imageGrid()).toStrictEqual(['a.png', 'b.png']);
  });

  it('titre de la grille : « Grille », sans sa taille', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#grid-title').textContent.trim()).toBe('Grille');
  });

  it('champ « lignes » vidé dans le formulaire : les cases restent en place', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    component.toggleSetting('grid');
    fixture.detectChanges();

    const rowsInput = fixture.nativeElement.querySelector('app-number-setting input') as HTMLInputElement;
    rowsInput.value = '';
    rowsInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(Object.keys(component.screenToModify.values[12]).length).toBe(4);
  });

  it('média retiré dans le panneau de la case → libéré à la sortie, et pas du tout après « Annuler » (régression)', async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], id), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.setGridSize(1, 1);       // instantané d'annulation
    component.queueMediaRelease({ref: 'TestProject/a.png', type: 'image'}); // image retirée dans le panneau
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();

    component.undo();
    await component.commitMediaJournal();
    expect(idbSpy.deleteFile).not.toHaveBeenCalledWith('TestProject/a.png');
  });

  it("média retiré dans le panneau de la case, sans annulation → libéré à la sortie de l'éditeur", async () => {
    createComponent(makeFilledGrid());
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], id), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.queueMediaRelease({ref: 'TestProject/a.png', type: 'image'});
    await component.commitMediaJournal();

    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/a.png');
  });

  // ─── openStimuliData ─────────────────────────────────────────────────────────

  it('openStimuliData — définit dataStimuli, activeCellIndex et stimuliOffcanvasReady', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);
    component.openStimuliData(0);

    expect(component.stimuliOffcanvasReady).toBe(true);
    expect(component.activeCellIndex).toBe(0);
    expect(component.dataStimuli.cell).toBe(0);
    expect(component.dataStimuli.rows).toBe(1);
    expect(component.dataStimuli.cols).toBe(1);
  });

  // ─── openOffcanvasStimuli ─────────────────────────────────────────────────────

  it('openOffcanvasStimuli → ouvre le panneau de la case et y place le focus', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    const heading = document.createElement('h2');
    heading.tabIndex = -1;
    vi.spyOn(document, 'getElementById').mockReturnValue(heading);
    const focus = vi.spyOn(heading, 'focus').mockImplementation(() => undefined);

    component.openOffcanvasStimuli();
    await new Promise(resolve => setTimeout(resolve));

    expect(component.configStimuliOpen).toBe(true);
    expect(focus).toHaveBeenCalled();
  });

  it('closeConfigStimuli → ferme le panneau et rend le focus à la case', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.openStimuliData(0);
    const focusCell = vi.spyOn(component, 'focusCell').mockImplementation(() => undefined);

    component.closeConfigStimuli();

    expect(component.activeCellIndex).toBeNull();
    expect(component.stimuliOffcanvasReady).toBe(false);
    expect(focusCell).toHaveBeenCalledWith(0);
  });

  // ─── checkFileDurationAndTimeScreen ──────────────────────────────────────────

  it('checkFileDurationAndTimeScreen — durée > temps écran → showWarningMessage passe à true, aucun emit', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();
    component.fileDuration = 30;
    component.screenToModify.values[0] = true; // passage automatique activé
    component.screenToModify.values[1] = 10;

    vi.spyOn(component.selectedScreenChange, 'emit').mockImplementation(() => undefined);
    component.checkFileDurationAndTimeScreen();

    expect(component.showWarningMessage).toBe(true);
    expect(component.selectedScreenChange.emit).not.toHaveBeenCalled();
  });

  it('checkFileDurationAndTimeScreen — durée > temps écran et warning déjà affiché → émet et masque le warning', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();
    component.fileDuration = 30;
    component.screenToModify.values[0] = true; // passage automatique activé
    component.screenToModify.values[1] = 10;
    component.showWarningMessage = true;

    vi.spyOn(component.selectedScreenChange, 'emit').mockImplementation(() => undefined);
    component.checkFileDurationAndTimeScreen();

    expect(component.showWarningMessage).toBe(false);
    expect(component.selectedScreenChange.emit).toHaveBeenCalledWith({ screen: component.screenToModify, flag: false });
  });

  it('checkFileDurationAndTimeScreen — durée <= temps écran → émet et showWarningMessage false', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();
    component.fileDuration = 5;
    component.screenToModify.values[1] = 10;

    vi.spyOn(component.selectedScreenChange, 'emit').mockImplementation(() => undefined);
    component.checkFileDurationAndTimeScreen();

    expect(component.showWarningMessage).toBe(false);
    expect(component.selectedScreenChange.emit).toHaveBeenCalledWith({ screen: component.screenToModify, flag: false });
  });

  // ─── backToScreenList ─────────────────────────────────────────────────────────

  it('backToScreenList — transition → émet selectedScreenChange et appelle autoSave', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    vi.spyOn(component.selectedScreenChange, 'emit').mockImplementation(() => undefined);
    component.backToScreenList();

    expect(component.selectedScreenChange.emit).toHaveBeenCalledWith({ screen: component.screenToModify, flag: false });
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('backToScreenList');
  });

  it('backToScreenList — instruction + Video → checkFileDurationAndTimeScreen appelé', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();
    component.typeFile = 'Video';

    vi.spyOn(component, 'checkFileDurationAndTimeScreen').mockImplementation(() => undefined);
    component.backToScreenList();

    expect(component.checkFileDurationAndTimeScreen).toHaveBeenCalled();
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('backToScreenList');
  });

  it('backToScreenList — instruction + Son → checkFileDurationAndTimeScreen appelé', async () => {
    createComponent(makeInstruction('Son'));
    await fixture.whenStable();
    component.typeFile = 'Son';

    vi.spyOn(component, 'checkFileDurationAndTimeScreen').mockImplementation(() => undefined);
    component.backToScreenList();

    expect(component.checkFileDurationAndTimeScreen).toHaveBeenCalled();
  });

  it('backToScreenList — instruction + Image → émet directement sans check durée', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();
    component.typeFile = 'Image';

    vi.spyOn(component, 'checkFileDurationAndTimeScreen').mockImplementation(() => undefined);
    vi.spyOn(component.selectedScreenChange, 'emit').mockImplementation(() => undefined);
    component.backToScreenList();

    expect(component.checkFileDurationAndTimeScreen).not.toHaveBeenCalled();
    expect(component.selectedScreenChange.emit).toHaveBeenCalled();
  });

  // ─── getFileDuration ──────────────────────────────────────────────────────────

  it('getFileDuration — typeFile Video → crée un élément vidéo et définit src', async () => {
    createComponent(makeInstruction('Video'));
    await fixture.whenStable();
    component.typeFile = 'Video';

    const mockMedia = { src: '', preload: '', onloadedmetadata: null as any, duration: 0 };
    vi.spyOn(document, 'createElement').mockReturnValue(mockMedia as any);

    const file = new File(['vid'], 'video.mp4', { type: 'video/mp4' });
    component.getFileDuration(file);

    expect(document.createElement).toHaveBeenCalledWith('video');
    expect(mockMedia.src).toBe('blob:fake-url');
    expect(mockMedia.preload).toBe('metadata');
  });

  it('getFileDuration — typeFile Son → crée un élément audio', async () => {
    createComponent(makeInstruction('Son'));
    await fixture.whenStable();
    component.typeFile = 'Son';

    const mockMedia = { src: '', preload: '', onloadedmetadata: null as any, duration: 0 };
    vi.spyOn(document, 'createElement').mockReturnValue(mockMedia as any);

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mpeg' });
    component.getFileDuration(file);

    expect(document.createElement).toHaveBeenCalledWith('audio');
  });

  it('getFileDuration — typeFile Image → aucun élément media créé', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();
    component.typeFile = 'Image';

    const createSpy = vi.spyOn(document, 'createElement').mockImplementation(() => undefined as any);
    const file = new File(['img'], 'photo.png', { type: 'image/png' });
    component.getFileDuration(file);

    expect(createSpy).not.toHaveBeenCalled();
  });

  it('getFileDuration — onloadedmetadata → fileDuration mis à jour', async () => {
    createComponent(makeInstruction('Son'));
    await fixture.whenStable();
    component.typeFile = 'Son';

    let metaHandler: any = null;
    const mockMedia = {
      src: '',
      preload: '',
      set onloadedmetadata(fn: any) { metaHandler = fn; },
      get onloadedmetadata() { return metaHandler; },
      duration: 42
    };
    vi.spyOn(document, 'createElement').mockReturnValue(mockMedia as any);

    const file = new File(['snd'], 'son.mp3', { type: 'audio/mpeg' });
    component.getFileDuration(file);
    metaHandler();

    expect(component.fileDuration).toBe(42);
  });

  // ─── Barre d'outils ───────────────────────────────────────────────────────────

  /** Construit un écran stimuli avec une grille rows×cols et des cellules personnalisables. */
  function makeStimuliGrid(rows: number, cols: number, cells: { [key: number]: any }): any {
    const screen = makeStimuli();
    screen.values[0] = rows;
    screen.values[1] = cols;
    screen.values[12] = cells;
    return screen;
  }

  function cell(overrides: any = {}): any {
    return { imageName: '', imageId: '', imageFile: undefined, soundName: '', soundId: '', soundFile: undefined, goodAnswer: false, visible: true, ...overrides };
  }

  // ─── toggleDuplicateMode ────────────────────────────────────────────────────

  it('toggleDuplicateMode — active le mode et désactive les autres modes', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.deleteMode = true;
    component.swapMode = true;
    component.multiSelectMode = true;
    component.selectedCells.add(0);

    component.toggleDuplicateMode();

    expect(component.duplicateMode).toBe(true);
    expect(component.deleteMode).toBe(false);
    expect(component.swapMode).toBe(false);
    expect(component.multiSelectMode).toBe(false);
    expect(component.selectedCells.size).toBe(0);
  });

  it('toggleDuplicateMode — second appel désactive le mode', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    component.toggleDuplicateMode();
    component.toggleDuplicateMode();

    expect(component.duplicateMode).toBe(false);
  });

  // ─── toggleDeleteMode ───────────────────────────────────────────────────────

  it('toggleDeleteMode — active le mode et désactive les autres', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.duplicateMode = true;
    component.swapMode = true;
    component.multiSelectMode = true;

    component.toggleDeleteMode();

    expect(component.deleteMode).toBe(true);
    expect(component.duplicateMode).toBe(false);
    expect(component.swapMode).toBe(false);
    expect(component.multiSelectMode).toBe(false);
  });

  // ─── toggleSwapMode ─────────────────────────────────────────────────────────

  it('toggleSwapMode — active le mode et réinitialise la source', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.duplicateMode = true;
    component.deleteMode = true;

    component.toggleSwapMode();

    expect(component.swapMode).toBe(true);
    expect(component.swapSourceIndex).toBeNull();
    expect(component.duplicateMode).toBe(false);
    expect(component.deleteMode).toBe(false);
  });

  // ─── toggleMultiSelectMode ──────────────────────────────────────────────────

  it('toggleMultiSelectMode — active le mode et vide la sélection', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.duplicateMode = true;
    component.deleteMode = true;

    component.toggleMultiSelectMode();

    expect(component.multiSelectMode).toBe(true);
    expect(component.selectedCells.size).toBe(0);
    expect(component.duplicateMode).toBe(false);
    expect(component.deleteMode).toBe(false);
  });

  for (const tool of ['toggleDuplicateMode', 'toggleSwapMode', 'toggleDeleteMode'] as const) {
    it(`${tool} — referme la case ouverte : plus de contour de case active pris pour une case choisie`, async () => {
      createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell() }));
      await fixture.whenStable();
      vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);
      component.openStimuliData(0);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.cell-slot.is-active')).not.toBeNull();

      component[tool]();
      fixture.detectChanges();

      expect(component.activeCellIndex).toBeNull();
      expect(component.stimuliOffcanvasReady).toBe(false);
      expect(fixture.nativeElement.querySelector('.cell-slot.is-active')).toBeNull();
    });
  }

  it('confirmation de suppression → numéros des cases, dans l\'ordre de la grille', async () => {
    createComponent(makeStimuliGrid(2, 3, { 0: cell(), 1: cell(), 2: cell(), 3: cell(), 4: cell(), 5: cell() }));
    await fixture.whenStable();
    component.toggleMultiSelectMode();
    component.openStimuliData(4);
    component.openStimuliData(1);
    component.openStimuliData(3);

    component.onDeleteClick();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.confirm-bar p').textContent.trim())
      .toBe('Supprimer les cases 2, 4 et 5 ? Elles deviendront des emplacements vides. Vous pourrez annuler tant que vous restez dans cet écran.');
  });

  it('toggleMultiSelectMode — referme la case ouverte : plus de contour de case active pris pour une sélection', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell() }));
    await fixture.whenStable();
    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);
    component.openStimuliData(0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cell-slot.is-active')).not.toBeNull();

    component.toggleMultiSelectMode();
    fixture.detectChanges();

    expect(component.activeCellIndex).toBeNull();
    expect(component.stimuliOffcanvasReady).toBe(false);
    expect(fixture.nativeElement.querySelector('.cell-slot.is-active')).toBeNull();
    expect(fixture.nativeElement.querySelector('.cell-slot.is-selected')).toBeNull();
  });

  // ─── onDeleteClick ──────────────────────────────────────────────────────────

  it('onDeleteClick — hors multi-sélection → bascule le mode suppression', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    vi.spyOn(component, 'toggleDeleteMode').mockImplementation(() => undefined);

    component.onDeleteClick();

    expect(component.toggleDeleteMode).toHaveBeenCalled();
  });

  it('onDeleteClick — multi-sélection avec cases sélectionnées → supprime la sélection', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell() }));
    await fixture.whenStable();
    component.multiSelectMode = true;
    component.selectedCells.add(0);

    component.onDeleteClick();

    // une case avec données → confirmation en attente
    expect(component.pendingDeleteCells).toStrictEqual([0]);
  });

  it('onDeleteClick — multi-sélection sans sélection → ne fait rien', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.multiSelectMode = true;
    vi.spyOn(component, 'toggleDeleteMode').mockImplementation(() => undefined);

    component.onDeleteClick();

    expect(component.toggleDeleteMode).not.toHaveBeenCalled();
    expect(component.pendingDeleteCells).toBeNull();
  });

  // ─── duplicateCell ──────────────────────────────────────────────────────────

  it('duplicateCell — copie image/son et incrémente le refCount des fichiers', async () => {
    const cells = {
      0: cell({ imageName: 'img.png', imageId: 'TestProject/img.png', soundName: 'snd.mp3', soundId: 'TestProject/snd.mp3' }),
      1: cell({ visible: false })
    };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();

    component.duplicateCell(0, 1);

    expect(component.screenToModify.values[12][1].imageId).toBe('TestProject/img.png');
    expect(component.screenToModify.values[12][1].soundId).toBe('TestProject/snd.mp3');
    expect(component.screenToModify.values[12][1].visible).toBe(true);
    expect(idbSpy.incrementRef).toHaveBeenCalledWith('TestProject/img.png');
    expect(idbSpy.incrementRef).toHaveBeenCalledWith('TestProject/snd.mp3');
  });

  it('duplicateCell — source sans fichier → aucun incrementRef', async () => {
    const cells = { 0: cell({ imageName: 'libre' }), 1: cell({ visible: false }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();

    component.duplicateCell(0, 1);

    expect(idbSpy.incrementRef).not.toHaveBeenCalled();
  });

  it('duplicateCell — source identique à la cible → ne fait rien', async () => {
    const cells = { 0: cell({ imageId: 'TestProject/img.png' }) };
    createComponent(makeStimuliGrid(1, 1, cells));
    await fixture.whenStable();

    component.duplicateCell(0, 0);

    expect(idbSpy.incrementRef).not.toHaveBeenCalled();
  });

  // ─── confirmOverwrite / cancelOverwrite ─────────────────────────────────────

  it('confirmOverwrite — duplique vers la cible en attente puis ferme le mode', async () => {
    const cells = {
      0: cell({ imageId: 'TestProject/img.png' }),
      1: cell({ imageName: 'occupe.png', imageId: 'TestProject/occupe.png' })
    };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.duplicateSourceIndex = 0;
    component.pendingDuplicateTarget = 1;

    component.confirmOverwrite();

    expect(component.screenToModify.values[12][1].imageId).toBe('TestProject/img.png');
    expect(component.pendingDuplicateTarget).toBeNull();
    expect(component.duplicateSourceIndex).toBeNull();
    expect(component.duplicateMode).toBe(false);
  });

  it('cancelOverwrite — réinitialise la cible en attente', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.pendingDuplicateTarget = 1;

    component.cancelOverwrite();

    expect(component.pendingDuplicateTarget).toBeNull();
  });

  // ─── confirmDelete / cancelDelete ───────────────────────────────────────────

  it('mode Supprimer — la case cliquée a le contour de la sélection multiple jusqu\'à la réponse', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell() }));
    await fixture.whenStable();
    component.toggleDeleteMode();
    component.openStimuliData(1);
    fixture.detectChanges();

    const selected = fixture.nativeElement.querySelectorAll('.cell-slot.is-selected');
    expect(selected.length).toBe(1);
    expect(selected[0].querySelector('#stimuli-cell-1')).not.toBeNull();

    component.cancelDelete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cell-slot.is-selected')).toBeNull();
  });

  it('confirmDelete — supprime les cases en attente et libère les fichiers', async () => {
    const cells = {
      0: cell({ imageName: 'img.png', imageId: 'TestProject/img.png' }),
      1: cell()
    };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File([''], 'img.png'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));
    component.pendingDeleteCells = [0];

    component.confirmDelete();
    await fixture.whenStable();

    // La case 1 devient un emplacement vide ; sa colonne, vide, est retirée.
    expect(Number(component.screenToModify.values[1])).toBe(1);
    expect(component.screenToModify.values[12][0].imageName).toBe('');
    expect(component.screenToModify.values[12][0].visible).toBe(true);
    expect(component.pendingDeleteCells).toBeNull();
    // Libération différée pour permettre l'annulation…
    expect(idbSpy.releaseFile).not.toHaveBeenCalled();
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();
    // … puis appliquée à la sortie de l'éditeur.
    await component.commitMediaJournal();
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/img.png');
  });

  it('cancelDelete — réinitialise les cases en attente', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.pendingDeleteCells = [0, 1];

    component.cancelDelete();

    expect(component.pendingDeleteCells).toBeNull();
  });

  // ─── requestDelete ──────────────────────────────────────────────────────────

  it('onDeleteClick (multi) — toutes les cases supprimées → il reste un seul emplacement vide (grille 1×1)', async () => {
    const cells = { 0: cell({ imageName: 'a.png' }), 1: cell({ imageName: 'b.png' }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.multiSelectMode = true;
    component.selectedCells.add(0);
    component.selectedCells.add(1);

    component.onDeleteClick();
    expect(component.pendingDeleteCells).toStrictEqual([0, 1]);
    component.confirmDelete();

    expect(Number(component.screenToModify.values[0])).toBe(1);
    expect(Number(component.screenToModify.values[1])).toBe(1);
    expect(Object.keys(component.screenToModify.values[12])).toStrictEqual(['0']);
    expect(component.screenToModify.values[12][0]).toMatchObject({emptySlot: true, visible: false, imageName: ''});
    expect(flashSpy.show).not.toHaveBeenCalled();
  });

  it('suppression → la case devient un emplacement vide ; sa colonne, entièrement vide, est retirée (annulable)', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell() }));
    await fixture.whenStable();
    component.deleteMode = true;

    component.openStimuliData(1);
    component.confirmDelete();

    expect(Number(component.screenToModify.values[1])).toBe(1);
    expect(component.screenToModify.values[12][1]).toBeUndefined();
    expect(component.screenToModify.values[12][0].imageName).toBe('a.png');
    expect(component.announcement).toContain('colonnes : 1');

    component.undo();
    expect(Number(component.screenToModify.values[1])).toBe(2);
    expect(component.screenToModify.values[12][1]).toMatchObject({visible: true, imageName: ''});
    expect(isEmptySlot(component.screenToModify.values[12][1])).toBe(false);
  });

  it('suppression dans une grille 2×2 → emplacement vide gardé tant que sa ligne et sa colonne ont des cases', async () => {
    createComponent(makeStimuliGrid(2, 2, {
      0: cell({imageName: 'a.png'}), 1: cell({imageName: 'b.png'}),
      2: cell({imageName: 'c.png'}), 3: cell({imageName: 'd.png'}),
    }));
    await fixture.whenStable();
    component.deleteMode = true;

    component.openStimuliData(1);
    component.confirmDelete();
    expect(Number(component.screenToModify.values[1])).toBe(2);
    expect(isEmptySlot(component.screenToModify.values[12][1])).toBe(true);

    // La case 4 supprimée à son tour : la colonne de droite n'a plus que des emplacements vides.
    component.deleteMode = true;
    component.openStimuliData(3);
    component.confirmDelete();
    expect(Number(component.screenToModify.values[0])).toBe(2);
    expect(Number(component.screenToModify.values[1])).toBe(1);
    expect(imageGrid()).toStrictEqual(['a.png', 'c.png']);
  });

  it('suppression d\'une ligne entière → la ligne est retirée, les autres cases gardent leur place', async () => {
    createComponent(makeStimuliGrid(3, 2, {
      0: cell({imageName: 'a.png'}), 1: cell({imageName: 'b.png'}),
      2: cell({imageName: 'c.png'}), 3: cell({imageName: 'd.png'}),
      4: cell({imageName: 'e.png'}), 5: cell({imageName: 'f.png'}),
    }));
    await fixture.whenStable();
    component.multiSelectMode = true;
    component.selectedCells.add(2);
    component.selectedCells.add(3);

    component.onDeleteClick();
    component.confirmDelete();

    expect(Number(component.screenToModify.values[0])).toBe(2);
    expect(imageGrid()).toStrictEqual(['a.png', 'b.png', 'e.png', 'f.png']);
  });

  it('suppression d\'une case vide affichée → confirmation demandée avant d\'en faire un emplacement vide', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'a.png' }), 1: cell({ goodAnswer: true }) }));
    await fixture.whenStable();
    component.deleteMode = true;

    component.openStimuliData(1);

    expect(component.pendingDeleteCells).toStrictEqual([1]);
    expect(component.screenToModify.values[12][1].visible).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirm-bar').textContent)
      .toContain('Supprimer la case 2 ? Elle deviendra un emplacement vide.');

    component.cancelDelete();
    expect(component.screenToModify.values[12][1]).toMatchObject({ visible: true, goodAnswer: true });
  });

  it('case vide non affichée en mode suppression → confirmation, puis emplacement vide', async () => {
    createComponent(makeStimuliGrid(2, 2, { 0: cell({ imageName: 'a.png' }), 1: cell({ visible: false }), 2: cell(), 3: cell() }));
    await fixture.whenStable();
    component.deleteMode = true;

    component.openStimuliData(1);
    expect(component.pendingDeleteCells).toStrictEqual([1]);
    component.confirmDelete();

    expect(isEmptySlot(component.screenToModify.values[12][1])).toBe(true);
  });

  it('emplacement vide en mode suppression ou en sélection multiple → ignoré', async () => {
    createComponent(makeStimuliGrid(2, 2, { 0: cell(), 1: emptySlotCell(), 2: cell(), 3: cell() }));
    await fixture.whenStable();

    component.deleteMode = true;
    component.openStimuliData(1);
    expect(component.pendingDeleteCells).toBeNull();
    expect(component.canUndo).toBe(false);

    component.toggleMultiSelectMode();
    component.openStimuliData(1);
    expect(component.selectedCells.size).toBe(0);
  });

  // ─── swapCells ──────────────────────────────────────────────────────────────

  it('swapCells — échange le contenu de deux cases', async () => {
    const cells = { 0: cell({ imageName: 'a.png' }), 1: cell({ imageName: 'b.png' }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();

    component.swapCells(0, 1);

    expect(component.screenToModify.values[12][0].imageName).toBe('b.png');
    expect(component.screenToModify.values[12][1].imageName).toBe('a.png');
  });

  // ─── openStimuliData — sélection multiple ───────────────────────────────────

  it('openStimuliData — multi-sélection : ajoute puis retire une case de la sélection', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell(), 1: cell() }));
    await fixture.whenStable();
    component.multiSelectMode = true;

    component.openStimuliData(0);
    expect(component.selectedCells.has(0)).toBe(true);

    component.openStimuliData(0);
    expect(component.selectedCells.has(0)).toBe(false);
  });

  it('openStimuliData — mode suppression : déclenche requestDelete sur la case', async () => {
    const cells = { 0: cell({ imageName: 'a.png' }), 1: cell() };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.deleteMode = true;

    component.openStimuliData(0);

    expect(component.pendingDeleteCells).toStrictEqual([0]);
  });

  // ─── undo ───────────────────────────────────────────────────────────────────

  it('undo — restaure le dernier snapshot et réinitialise les modes', async () => {
    const cells = { 0: cell({ imageName: 'img.png', imageId: 'TestProject/img.png' }), 1: cell() };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File([''], 'img.png'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    // Suppression (sauvegarde un snapshot), puis undo
    component.pendingDeleteCells = [0];
    component.confirmDelete();
    await fixture.whenStable();
    expect(component.canUndo).toBe(true);

    component.undo();

    expect(component.screenToModify.values[12][0].imageName).toBe('img.png');
    expect(component.deleteMode).toBe(false);
    expect(component.duplicateMode).toBe(false);
  });

  it('undo — sans historique → ne lève pas d\'erreur', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    expect(component.canUndo).toBe(false);
    expect(() => component.undo()).not.toThrow();
  });

  // ─── zoomIn / zoomOut ───────────────────────────────────────────────────────

  it('zoom par défaut → cases de 160 px (fenêtre de test de 800 px de large)', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    expect(component.cellSize).toBe(160);
    expect(component.canZoomIn).toBe(true);
    expect(component.canZoomOut).toBe(true);
  });

  it('zoomIn — augmente cellSize sans dépasser le maximum (208)', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.cellSize = 200;

    component.zoomIn();

    expect(component.cellSize).toBe(208); // 200 + 20 plafonné à 208
    expect(component.canZoomIn).toBe(false);
  });

  it('zoomOut — diminue cellSize sans descendre sous le minimum (48)', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.cellSize = 56;

    component.zoomOut();

    expect(component.cellSize).toBe(48); // plancher à 48
    expect(component.canZoomOut).toBe(false);
  });

  // ─── openStimuliData — mode échange ─────────────────────────────────────────

  it('openStimuliData — mode échange : 1er clic définit la source, 2e clic échange', async () => {
    const cells = { 0: cell({ imageName: 'a.png' }), 1: cell({ imageName: 'b.png' }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.swapMode = true;

    component.openStimuliData(0);
    expect(component.swapSourceIndex).toBe(0);

    component.openStimuliData(1);

    expect(component.screenToModify.values[12][0].imageName).toBe('b.png');
    expect(component.screenToModify.values[12][1].imageName).toBe('a.png');
    expect(component.swapMode).toBe(false);
    expect(component.swapSourceIndex).toBeNull();
  });

  it('openStimuliData — mode échange : re-cliquer la source l\'annule', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell(), 1: cell() }));
    await fixture.whenStable();
    component.swapMode = true;

    component.openStimuliData(0);
    component.openStimuliData(0);

    expect(component.swapSourceIndex).toBeNull();
  });

  // ─── openStimuliData — mode duplication ─────────────────────────────────────

  it('openStimuliData — duplication vers une case vide : duplique directement', async () => {
    const cells = { 0: cell({ imageName: 'a.png', imageId: 'TestProject/a.png' }), 1: cell({ visible: false }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.duplicateMode = true;

    component.openStimuliData(0);
    expect(component.duplicateSourceIndex).toBe(0);

    component.openStimuliData(1);

    expect(component.screenToModify.values[12][1].imageName).toBe('a.png');
    expect(component.duplicateMode).toBe(false);
  });

  it('openStimuliData — duplication vers une case occupée : demande confirmation', async () => {
    const cells = {
      0: cell({ imageName: 'a.png' }),
      1: cell({ imageName: 'occupe.png' })
    };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();
    component.duplicateMode = true;
    component.duplicateSourceIndex = 0;

    component.openStimuliData(1);

    expect(component.pendingDuplicateTarget).toBe(1);
  });

  it('openStimuliData — case non affichée : ouverte dans le panneau, toujours non affichée', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ visible: false }) }));
    await fixture.whenStable();
    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);

    component.openStimuliData(0);

    expect(component.activeCellIndex).toBe(0);
    expect(component.screenToModify.values[12][0].visible).toBe(false);
    expect(component.canUndo).toBe(false);
  });

  it('openStimuliData — mode normal : ouvre le panneau de configuration', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell() }));
    await fixture.whenStable();
    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);

    component.openStimuliData(0);

    expect(component.activeCellIndex).toBe(0);
    expect(component.stimuliOffcanvasReady).toBe(true);
  });

  // ─── canAddAdjacent ─────────────────────────────────────────────────────────

  it('canAddAdjacent — voisin dans la grille (affiché ou non) → false', async () => {
    const cells = { 0: cell(), 1: cell({ visible: false }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();

    expect(component.canAddAdjacent(0, 'right')).toBe(false);
    expect(component.canAddAdjacent(1, 'left')).toBe(false);
  });

  it('canAddAdjacent — voisin hors grille → true', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell() }));
    await fixture.whenStable();

    expect(component.canAddAdjacent(0, 'left')).toBe(true);
  });

  // ─── addAdjacent ────────────────────────────────────────────────────────────

  function clickEvent(): Event {
    const e = new Event('click');
    vi.spyOn(e, 'stopPropagation').mockImplementation(() => undefined);
    return e;
  }

  it('addAdjacent — voisin dans la grille → aucun changement', async () => {
    const cells = { 0: cell(), 1: cell({ visible: false }) };
    createComponent(makeStimuliGrid(1, 2, cells));
    await fixture.whenStable();

    component.addAdjacent(clickEvent(), 0, 'right');

    expect(component.screenToModify.values[12][1].visible).toBe(false);
    expect(Number(component.screenToModify.values[1])).toBe(2);
    expect(component.canUndo).toBe(false);
  });

  it('addAdjacent — bas hors grille → ajoute une ligne', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell() }));
    await fixture.whenStable();

    component.addAdjacent(clickEvent(), 0, 'bottom');

    expect(Number(component.screenToModify.values[0])).toBe(2); // +1 ligne
    // la case ajoutée est vide et affichée
    expect(component.screenToModify.values[12][1].visible).toBe(true);
  });

  it('addAdjacent — haut hors grille → ajoute une ligne au-dessus et décale', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ imageName: 'base.png' }) }));
    await fixture.whenStable();

    component.addAdjacent(clickEvent(), 0, 'top');

    expect(Number(component.screenToModify.values[0])).toBe(2);
    // l'ancienne case 0 est décalée en bas (index = cols)
    expect(component.screenToModify.values[12][1].imageName).toBe('base.png');
  });

  it('addAdjacent — droite hors grille → ajoute une colonne', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ imageName: 'base.png' }) }));
    await fixture.whenStable();

    component.addAdjacent(clickEvent(), 0, 'right');

    expect(Number(component.screenToModify.values[1])).toBe(2);
    expect(component.screenToModify.values[12][0].imageName).toBe('base.png');
  });

  it('addAdjacent — gauche hors grille → ajoute une colonne et décale', async () => {
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ imageName: 'base.png' }) }));
    await fixture.whenStable();

    component.addAdjacent(clickEvent(), 0, 'left');

    expect(Number(component.screenToModify.values[1])).toBe(2);
    // l'ancienne case est décalée à droite (index 1)
    expect(component.screenToModify.values[12][1].imageName).toBe('base.png');
    expect(component.screenToModify.values[12][0].visible).toBe(true);
  });

  // ─── setInstructionPreview / setStimuliPreview (révocation d'URL) ───────────

  it('setInstructionPreview — remplace une URL existante → révoque l\'ancienne', async () => {
    createComponent(makeInstruction('Image'));
    await fixture.whenStable();

    (component as any).setInstructionPreview('blob:url-1');
    (component as any).setInstructionPreview('blob:url-2');

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url-1');
    expect(component.instructionFile).toBe('blob:url-2');
  });

  it('setStimuliPreview — URL vide → réinitialise sans conserver d\'objectUrl', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();

    (component as any).setStimuliPreview('blob:url-1');
    (component as any).setStimuliPreview('');

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url-1');
    expect(component.stimuliFile).toBe('');
  });

  // ─── resolveStimuliSoundFile (branches Blob et fallback) ────────────────────

  it('checkStimuliSoundFileExist — IDB renvoie un Blob (pas File) → crée un File', async () => {
    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();
    const blob = new Blob(['snd'], { type: 'audio/mp3' });
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: blob, type: 'sound', lastEdit: new Date(), refCount: 1
    } as any));

    const result = await component.checkStimuliSoundFileExist();

    expect(result).toBe(true);
    expect(component.screenToModify.values[11] instanceof File).toBe(true);
  });

  it('checkStimuliSoundFileExist — getFile mauvais type → fallback getAllFiles', async () => {
    createComponent(makeStimuli('son.mp3', 'TestProject/son.mp3'));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/son.mp3', file: new File([''], 'son.mp3'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));
    idbSpy.getAllFiles.mockReturnValue(Promise.resolve([
      { id: 'TestProject/son.mp3', file: new File(['snd'], 'son.mp3'), type: 'sound', lastEdit: new Date(), refCount: 1 }
    ] as any));

    const result = await component.checkStimuliSoundFileExist();

    expect(result).toBe(true);
  });

  it('checkStimuliSoundFileExist — valeur vide → réinitialise la preview et retourne false', async () => {
    createComponent(makeStimuli('', ''));
    await fixture.whenStable();

    const result = await component.checkStimuliSoundFileExist();

    expect(result).toBe(false);
    expect(component.stimuliFile).toBe('');
  });

  // ─── Miniatures de la grille ─────────────────────────────────────────────────

  it('mode édition → miniature décorative de l\'image, nom toujours affiché', async () => {
    const mockFile = new File(['img'], 'a.png', { type: 'image/png' });
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ imageName: 'a.png', imageId: 'TestProject/a.png', imageFile: mockFile }) }));
    await fixture.whenStable();
    fixture.detectChanges();

    const thumbnail: HTMLImageElement = fixture.nativeElement.querySelector('img.cell__thumbnail');
    expect(thumbnail.getAttribute('alt')).toBe('');
    expect(fixture.nativeElement.querySelector('.cell__name').textContent).toContain('a.png');
  });

  it('cellImageUrl — fichier pas encore chargé → cherché une seule fois, puis affiché', async () => {
    const mockFile = new File(['img'], 'a.png', { type: 'image/png' });
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/a.png', file: mockFile, type: 'image', lastEdit: new Date()
    } as any));
    const target = cell({ imageName: 'a.png', imageId: 'TestProject/a.png' });
    createComponent(makeStimuliGrid(1, 1, { 0: target }));
    await fixture.whenStable();
    idbSpy.getFile.mockClear();

    expect(component.cellImageUrl(target)).toBe('blob:fake-url');
    expect(component.cellImageUrl(target)).toBe('blob:fake-url');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(idbSpy.getFile).not.toHaveBeenCalled();
  });

  it('cellImageUrl — fichier introuvable → aucune nouvelle recherche, nom affiché', async () => {
    const target = cell({ imageName: 'perdu.png', imageId: 'TestProject/perdu.png' });
    createComponent(makeStimuliGrid(1, 1, { 0: target }));
    await fixture.whenStable();
    fixture.detectChanges();
    const calls = idbSpy.getFile.mock.calls.length;

    expect(component.cellImageUrl(target)).toBeNull();
    expect(idbSpy.getFile.mock.calls.length).toBe(calls);
    expect(fixture.nativeElement.querySelector('img.cell__thumbnail')).toBeNull();
    expect(fixture.nativeElement.querySelector('.cell__name').textContent).toContain('perdu.png');
  });

  it('cellImageUrl — l\'image change pendant la recherche → le résultat tardif est ignoré', async () => {
    const mockFile = new File(['img'], 'a.png', { type: 'image/png' });
    let resolveFile!: (value: any) => void;
    idbSpy.getFile.mockReturnValue(new Promise(resolve => resolveFile = resolve));
    const target = cell({ imageName: 'a.png', imageId: 'TestProject/a.png' });
    component = TestBed.createComponent(ModifyScreenComponent).componentInstance;

    component.cellImageUrl(target);
    target.imageName = '';
    resolveFile({ id: 'TestProject/a.png', file: mockFile, type: 'image', lastEdit: new Date() });
    await new Promise(resolve => setTimeout(resolve));

    expect(target.imageFile).toBeUndefined();
  });

  it('cellImageUrl — cases sans image → aucune URL', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ visible: false }), 1: cell({ imageName: '' }) }));
    await fixture.whenStable();

    expect(component.cellImageUrl(component.screenToModify.values[12][0])).toBeNull();
    expect(component.cellImageUrl(component.screenToModify.values[12][1])).toBeNull();
    expect(component.cellImageUrl(undefined)).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('sortie de l\'éditeur → les URLs des miniatures sont révoquées', async () => {
    const mockFile = new File(['img'], 'a.png', { type: 'image/png' });
    createComponent(makeStimuliGrid(1, 1, { 0: cell({ imageName: 'a.png', imageFile: mockFile }) }));
    await fixture.whenStable();
    fixture.detectChanges();

    fixture.destroy();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake-url');
  });

  it('case avec un média incompatible → signalée à l\'œil et au lecteur d\'écran', async () => {
    createComponent(makeStimuliGrid(1, 2, { 0: cell({ imageName: 'papillon.svg' }), 1: cell({ imageName: 'ok.png' }) }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.cell__warning').length).toBe(1);
    expect(component.cellLabel(0)).toContain('format non lu par GazePlay-Learning');
    expect(component.cellLabel(1)).not.toContain('format non lu par GazePlay-Learning');
  });

  // ─── Annulation et médias ────────────────────────────────────────────────────

  it('undo après suppression → la case et ses médias sont restaurés, aucune libération à la sortie', async () => {
    createComponent(makeStimuliGrid(1, 2, {
      0: cell({imageName: 'chat.png', imageId: 'TestProject/chat.png'}),
      1: cell({imageName: 'chien.png', imageId: 'TestProject/chien.png'}),
    }));
    await fixture.whenStable();
    component.pendingDeleteCells = [0];
    component.confirmDelete();

    component.undo();
    await component.commitMediaJournal();

    expect(component.screenToModify.values[12][0].imageName).toBe('chat.png');
    expect(component.screenToModify.values[12][0].visible).toBe(true);
    expect(idbSpy.releaseFile).not.toHaveBeenCalled();
    expect(idbSpy.deleteFile).not.toHaveBeenCalled();
  });

  it('undo après duplication → la référence ajoutée est rendue', async () => {
    createComponent(makeStimuliGrid(1, 2, {
      0: cell({imageName: 'chat.png', imageId: 'TestProject/chat.png'}),
      1: cell(),
    }));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/chat.png', file: new File([''], 'chat.png'), type: 'image', lastEdit: new Date(), refCount: 2
    } as any));

    component.toggleDuplicateMode();
    component.openStimuliData(0);
    component.openStimuliData(1);
    await fixture.whenStable();
    expect(idbSpy.incrementRef).toHaveBeenCalledWith('TestProject/chat.png');

    component.undo();
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));

    expect(idbSpy.releaseFile).toHaveBeenCalledWith('TestProject/chat.png');
    expect(component.screenToModify.values[12][1].imageName).toBe('');
  });

  it('duplication vers une case remplie → ancien média libéré à la sortie', async () => {
    createComponent(makeStimuliGrid(1, 2, {
      0: cell({imageName: 'chat.png', imageId: 'TestProject/chat.png'}),
      1: cell({imageName: 'chien.png', imageId: 'TestProject/chien.png'}),
    }));
    await fixture.whenStable();
    idbSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], 'f.png'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.duplicateCell(0, 1);
    await component.commitMediaJournal();

    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/chien.png');
    expect(idbSpy.deleteFile).not.toHaveBeenCalledWith('TestProject/chat.png');
  });

  it('ngOnDestroy → applique les libérations en attente', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();
    const commit = vi.spyOn(component, 'commitMediaJournal').mockReturnValue(Promise.resolve());

    fixture.destroy();

    expect(commit).toHaveBeenCalled();
  });

  // ─── Changement de type d'écran ─────────────────────────────────────────────

  it('requestTypeChange — écran avec contenu → confirmation demandée', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();

    await component.requestTypeChange('transition');

    expect(confirmSpy.confirm).toHaveBeenCalled();
    expect(component.screenToModify.type).toBe('transition');
  });

  it('requestTypeChange — confirmation refusée → écran inchangé', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();
    confirmSpy.confirm.mockReturnValue(Promise.resolve(false));

    await component.requestTypeChange('stimuli');

    expect(component.screenToModify.type).toBe('instruction');
    expect(component.screenToModify.values[4]).toBe('photo.png');
  });

  it('requestTypeChange — écran vide → pas de confirmation', async () => {
    createComponent(makeTransition());
    await fixture.whenStable();

    await component.requestTypeChange('stimuli');

    expect(confirmSpy.confirm).not.toHaveBeenCalled();
    expect(component.screenToModify.type).toBe('stimuli');
  });

  it('changeTypeFile → l\'ancien média de la consigne sera libéré', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();
    idbSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: new File([''], 'photo.png'), type: 'image', lastEdit: new Date(), refCount: 1
    } as any));

    component.changeTypeFile('Texte');
    await component.commitMediaJournal();

    expect(component.screenToModify.values[4]).toBe('');
    expect(idbSpy.deleteFile).toHaveBeenCalledWith('TestProject/photo.png');
  });

  it('getInstructionFile — même fichier choisi à nouveau → contenu remplacé sans référence supplémentaire', async () => {
    createComponent(makeInstruction('Image', 'photo.png', 'TestProject/photo.png'));
    await fixture.whenStable();
    const file = new File(['v2'], 'photo.png', {type: 'image/png'});

    await component.getInstructionFile(file);

    expect(idbSpy.updateFile).toHaveBeenCalledWith('TestProject/photo.png', file, 'image');
    expect(idbSpy.addFile).not.toHaveBeenCalled();
    expect(idbSpy.incrementRef).not.toHaveBeenCalled();
  });

  // ─── Accessibilité de la grille ───────────────────────────────────────────────

  it('cellLabel → position, contenu et réponse attendue', async () => {
    createComponent(makeStimuliGrid(2, 2, {
      0: cell(), 1: cell(), 2: cell(),
      3: cell({imageName: 'chat.png', soundName: 'miaou.mp3', goodAnswer: true}),
    }));
    await fixture.whenStable();

    expect(component.cellLabel(3)).toBe('Case 4, ligne 2, colonne 2 : image chat.png, son miaou.mp3, bonne réponse');
  });

  it('cellLabel — case non affichée → indiquée comme telle', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell(), 1: cell({visible: false})}));
    await fixture.whenStable();
    expect(component.cellLabel(1)).toBe('Case 2, ligne 1, colonne 2 : sans image, non affichée');
  });

  it('emplacement vide → pointillés, « Emplacement vide », ni hachures ni pastille ; nom accessible', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell(), 1: emptySlotCell()}));
    await fixture.whenStable();
    fixture.detectChanges();

    const slot = fixture.nativeElement.querySelectorAll('.cell-slot')[1] as HTMLElement;
    expect(slot.classList).toContain('is-slot');
    expect(slot.classList).not.toContain('is-hidden');
    expect(slot.querySelector('.cell__state-label')?.textContent?.trim()).toBe('Emplacement vide');
    expect(slot.querySelector('.cell__answer')).toBeNull();
    expect(component.cellLabel(1)).toBe('Case 2, ligne 1, colonne 2 : emplacement vide');
  });

  it('emplacement vide → s\'ouvre dans le panneau de la case', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell({imageName: 'a.png'}), 1: emptySlotCell()}));
    await fixture.whenStable();
    vi.spyOn(component, 'openOffcanvasStimuli').mockImplementation(() => undefined);

    component.openStimuliData(1);

    expect(component.activeCellIndex).toBe(1);
    expect(component.dataStimuli.screen[component.dataStimuli.cell].emptySlot).toBe(true);
    expect(component.cellLabel(1)).toBe('Case 2, ligne 1, colonne 2 : emplacement vide — en cours de modification');
  });

  it('échanger une case avec un emplacement vide → la case se déplace ; colonne devenue vide retirée', async () => {
    createComponent(makeStimuliGrid(2, 2, {
      0: cell({imageName: 'a.png'}), 1: emptySlotCell(),
      2: cell({imageName: 'c.png'}), 3: cell({imageName: 'd.png'}),
    }));
    await fixture.whenStable();
    component.toggleSwapMode();

    component.openStimuliData(3);
    component.openStimuliData(1);

    // d.png monte dans l'emplacement ; la case 4 devient l'emplacement vide.
    expect(component.screenToModify.values[12][1].imageName).toBe('d.png');
    expect(isEmptySlot(component.screenToModify.values[12][3])).toBe(true);
    expect(Number(component.screenToModify.values[1])).toBe(2);

    component.toggleSwapMode();
    component.openStimuliData(1);
    component.openStimuliData(3);
    component.toggleSwapMode();
    component.openStimuliData(0);
    component.openStimuliData(1);
    // a.png et l'emplacement échangés : colonne de gauche = emplacement + c.png, conservée.
    expect(Number(component.screenToModify.values[1])).toBe(2);
  });

  it('dupliquer vers un emplacement vide → l\'emplacement devient la copie', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell({imageName: 'a.png', imageId: 'TestProject/a.png'}), 1: emptySlotCell()}));
    await fixture.whenStable();
    component.toggleDuplicateMode();

    component.openStimuliData(0);
    component.openStimuliData(1);

    expect(component.screenToModify.values[12][1]).toMatchObject({imageName: 'a.png', visible: true});
    expect(isEmptySlot(component.screenToModify.values[12][1])).toBe(false);
  });

  it('anciennes données : case absente de la grille → créée vide et non affichée à l\'ouverture', async () => {
    createComponent(makeStimuliGrid(1, 3, {0: cell({imageName: 'a.png'})}));
    await fixture.whenStable();

    expect(component.screenToModify.values[12][1]).toMatchObject({visible: false, imageName: ''});
    expect(component.screenToModify.values[12][2]).toMatchObject({visible: false, imageName: ''});
    expect(isEmptySlot(component.screenToModify.values[12][2])).toBe(false);
  });

  it('case vide → « Case vide affichée » ou hachurée avec « Case vide non affichée », sans pastille', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell(), 1: cell({visible: false})}));
    await fixture.whenStable();
    fixture.detectChanges();

    const slots = fixture.nativeElement.querySelectorAll('.cell-slot');
    expect(slots[0].classList).not.toContain('is-hidden');
    expect(slots[1].classList).toContain('is-hidden');
    expect(slots[1].querySelector('.cell__state-label')?.textContent?.trim()).toBe('Case vide non affichée');
    expect(slots[0].querySelector('.cell__state-label')?.textContent?.trim()).toBe('Case vide affichée');
    expect(slots[1].querySelector('.cell__answer')).toBeNull();
    expect(slots[0].querySelector('.cell__answer')).not.toBeNull();
  });

  it('case masquée avec une image → miniature hachurée, « Non affichée », sans pastille ; nom accessible', async () => {
    const image = new File(['img'], 'chat.png', {type: 'image/png'});
    createComponent(makeStimuliGrid(1, 2, {
      0: cell(),
      1: cell({imageName: 'chat.png', imageFile: image, goodAnswer: true, visible: false}),
    }));
    await fixture.whenStable();
    fixture.detectChanges();

    const slot = fixture.nativeElement.querySelectorAll('.cell-slot')[1] as HTMLElement;
    expect(slot.classList).toContain('is-hidden');
    expect(slot.querySelector('.cell__thumbnail')).not.toBeNull();
    expect(slot.querySelector('.cell__state-label')?.textContent?.trim()).toBe('Non affichée');
    expect(fixture.nativeElement.querySelectorAll('.cell-slot')[0].querySelector('.cell__state-label')?.textContent?.trim())
      .toBe('Case vide affichée');
    expect(slot.querySelector('.cell__answer')).toBeNull();
    expect(component.cellLabel(1)).toBe('Case 2, ligne 1, colonne 2 : image chat.png, non affichée');
  });

  it('case masquée avec un média → sélectionnable par les outils (multi-sélection, suppression)', async () => {
    createComponent(makeStimuliGrid(1, 3, {
      0: cell({imageName: 'a.png', visible: false}),
      1: cell({visible: false}),
      2: cell(),
    }));
    await fixture.whenStable();

    component.toggleMultiSelectMode();
    component.openStimuliData(0);
    component.openStimuliData(1);
    expect([...component.selectedCells]).toStrictEqual([0, 1]);

    component.onDeleteClick();
    component.confirmDelete();
    // Les deux colonnes devenues emplacements vides sont retirées : il reste la case 3.
    expect(Number(component.screenToModify.values[1])).toBe(1);
    expect(component.screenToModify.values[12][0]).toMatchObject({imageName: '', visible: true});
  });

  it('résumé sous la grille → cases affichées (dont bonnes réponses), vides affichées, non affichées', async () => {
    createComponent(makeStimuliGrid(2, 2, {
      0: cell({imageName: 'a.png', goodAnswer: true}),
      1: cell({imageName: 'b.png'}),
      2: cell(),
      3: cell({imageName: 'c.png', goodAnswer: true, visible: false}),
    }));
    await fixture.whenStable();
    fixture.detectChanges();

    const items = Array.from(fixture.nativeElement.querySelectorAll('.grid-summary li') as NodeListOf<HTMLElement>)
      .map(item => item.textContent?.trim());
    expect(items).toStrictEqual([
      'Cases affichées : 3 (dont 1 bonne(s) réponse(s))',
      'Cases vides affichées : 1',
      'Cases non affichées : 1',
      'Emplacements vides : 0',
    ]);
    expect(fixture.nativeElement.querySelector('.grid-summary')?.getAttribute('aria-label')).toBe('Résumé de la grille');
  });

  it('un seul bouton « Terminer et revenir à la liste » (en haut de la page)', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    fixture.detectChanges();

    const finish = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .filter(button => button.textContent?.includes('Terminer et revenir à la liste'));
    expect(finish.length).toBe(1);
    expect(finish[0].closest('header')).not.toBeNull();
  });

  it('réduction de la grille → une case masquée avec média retirée est annulable', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell({imageName: 'a.png'}), 1: cell({imageName: 'b.png', visible: false})}));
    await fixture.whenStable();

    component.setGridSize(1, 1);

    expect(component.canUndo).toBe(true);
    expect(component.screenToModify.values[12][1]).toBeUndefined();
  });

  it('pastille du numéro en bas à droite sur chaque case, avec ou sans média', async () => {
    createComponent(makeStimuliGrid(1, 3, {
      0: cell({imageName: 'a.png', soundName: 'b.mp3'}),
      1: cell(),
      2: cell({imageName: 'c.png', visible: false}),
    }));
    await fixture.whenStable();
    fixture.detectChanges();

    const numbers = Array.from(fixture.nativeElement.querySelectorAll('.cell-slot') as NodeListOf<HTMLElement>)
      .map(slot => slot.querySelectorAll('.cell__number'))
      .map(found => [found.length, found[0]?.textContent?.trim()]);
    expect(numbers).toStrictEqual([[1, '1'], [1, '2'], [1, '3']]);
  });

  it('les cases sont des boutons nommés, une seule dans l\'ordre de tabulation', async () => {
    createComponent(makeStimuliGrid(2, 2, {0: cell(), 1: cell(), 2: cell(), 3: cell()}));
    await fixture.whenStable();
    fixture.detectChanges();

    const cells = Array.from(fixture.nativeElement.querySelectorAll('button.cell') as NodeListOf<HTMLButtonElement>);
    expect(cells.length).toBe(4);
    cells.forEach(button => expect(button.getAttribute('aria-label')).toContain('Case'));
    expect(cells.filter(button => button.tabIndex === 0).length).toBe(1);
  });

  it('onGridKeydown → flèches, Début et Fin déplacent le focus dans la grille', async () => {
    createComponent(makeStimuliGrid(2, 3, {0: cell(), 1: cell(), 2: cell(), 3: cell(), 4: cell(), 5: cell()}));
    await fixture.whenStable();
    const focusCell = vi.spyOn(component, 'focusCell').mockImplementation(() => undefined);

    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'ArrowRight'}), 0);
    expect(focusCell).toHaveBeenCalledWith(1);
    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'ArrowDown'}), 1);
    expect(focusCell).toHaveBeenCalledWith(4);
    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'ArrowUp'}), 1);
    expect(focusCell).toHaveBeenCalledWith(1);
    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'End'}), 3);
    expect(focusCell).toHaveBeenCalledWith(5);
    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'Home'}), 5);
    expect(focusCell).toHaveBeenCalledWith(3);
  });

  it('onGridKeydown — Échap → quitte le mode actif', async () => {
    createComponent(makeStimuli());
    await fixture.whenStable();
    component.toggleSwapMode();

    component.onGridKeydown(new KeyboardEvent('keydown', {key: 'Escape'}), 0);

    expect(component.swapMode).toBe(false);
  });

  it('modeHint → consigne adaptée au mode actif', async () => {
    createComponent(makeStimuliGrid(1, 2, {0: cell(), 1: cell()}));
    await fixture.whenStable();
    expect(component.modeHint).toBe('');
    component.toggleSwapMode();
    expect(component.modeHint).toContain('première case');
    component.openStimuliData(0);
    expect(component.modeHint).toContain('seconde case');
  });

  // ─── Données antérieures à la clé `visible` ─────────────────────────────────

  it('ngOnInit — anciennes cases : emplacement supprimé et case vide non affichés, case avec média affichée', async () => {
    createComponent(makeStimuliGrid(1, 3, {
      0: {imageName: 'a.png', soundName: '', goodAnswer: true, hidden: false},
      1: {imageName: '', soundName: '', goodAnswer: false, hidden: true},
      2: {imageName: '', soundName: '', goodAnswer: true},
    }));
    await fixture.whenStable();

    const cells = component.screenToModify.values[12];
    expect(cells[0]).toMatchObject({visible: true, goodAnswer: true});
    expect(cells[1].visible).toBe(false);
    expect(cells[2]).toMatchObject({visible: false, goodAnswer: true});
    expect('hidden' in cells[1]).toBe(false);
  });

  it('agrandissement par les lignes ou colonnes → nouvelles cases vides affichées', async () => {
    createComponent(makeStimuliGrid(1, 1, {0: cell({imageName: 'a.png'})}));
    await fixture.whenStable();

    component.setGridSize(1, 3);

    expect(component.screenToModify.values[12][1].visible).toBe(true);
    expect(component.screenToModify.values[12][2].visible).toBe(true);
  });

  it('selectableMax → nombre de cases affichées (au moins 1)', async () => {
    createComponent(makeStimuliGrid(1, 3, {0: cell({imageName: 'a.png'}), 1: cell(), 2: cell({visible: false})}));
    await fixture.whenStable();
    expect(component.selectableMax).toBe(2);

    component.screenToModify.values[12] = {0: cell({visible: false}), 1: cell({visible: false}), 2: cell({visible: false})};
    expect(component.selectableMax).toBe(1);
  });

  // ─── Barre des réglages ──────────────────────────────────────────────────────

  it('en-tête → numéro de l\'écran sur le nombre d\'écrans', async () => {
    fixture = TestBed.createComponent(ModifyScreenComponent);
    component = fixture.componentInstance;
    component.screenToModify = makeStimuli();
    component.screenNumber = 3;
    component.screenCount = 7;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.gp-page-header__eyebrow').textContent).toContain('Écran 3 sur 7');
  });

  it('barre des réglages → un bouton par groupe avec sa valeur, un seul groupe ouvert à la fois', async () => {
    createComponent(makeStimuliGrid(2, 4, {}));
    await fixture.whenStable();
    fixture.detectChanges();

    const chips = Array.from(fixture.nativeElement.querySelectorAll('.settings-chip') as NodeListOf<HTMLButtonElement>);
    expect(chips.length).toBe(6);
    expect(chips[0].textContent).toContain('2 × 4');
    expect(chips.every(chip => chip.getAttribute('aria-expanded') === 'false')).toBe(true);
    expect(fixture.nativeElement.querySelector('.settings-bar__panel')).toBeNull();

    chips[0].click();
    fixture.detectChanges();
    expect(chips[0].getAttribute('aria-expanded')).toBe('true');
    expect(chips[0].getAttribute('aria-controls')).toBe('setting-panel-grid');
    expect(fixture.nativeElement.querySelector('#setting-panel-grid')).not.toBeNull();

    chips[2].click();
    fixture.detectChanges();
    expect(component.openSetting).toBe('selection');
    expect(fixture.nativeElement.querySelector('#setting-panel-grid')).toBeNull();

    chips[2].click();
    fixture.detectChanges();
    expect(component.openSetting).toBeNull();
  });

  it('barre des réglages — Échap → ferme le groupe et rend le focus à son bouton', async () => {
    vi.useFakeTimers();
    createComponent(makeStimuliGrid(1, 1, {0: cell()}));
    fixture.detectChanges();
    component.toggleSetting('fixation');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('#setting-panel-fixation')
      .dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    vi.runAllTimers();
    fixture.detectChanges();

    expect(component.openSetting).toBeNull();
    expect(document.activeElement?.id).toBe('setting-chip-fixation');
    vi.useRealTimers();
  });

  it('settingSummary → valeurs lisibles de chaque groupe', async () => {
    const screen = makeStimuliGrid(2, 3, {});
    screen.values[2] = true;
    screen.values[3] = 12.5;
    screen.values[4] = 1;
    screen.values[5] = 'BonneReponse';
    screen.values[6] = 2;
    screen.values[7] = true;
    screen.values[9] = true;
    screen.values[10] = 'consigne.mp3';
    createComponent(screen);
    await fixture.whenStable();

    expect(component.settingSummary('grid')).toBe('2 × 3');
    expect(component.settingSummary('next')).toBe('12,5 s');
    expect(component.settingSummary('selection')).toBe('2 · Bonnes réponses');
    expect(component.settingSummary('fixation')).toBe('1 s');
    expect(component.settingSummary('behaviour')).toBe('ordre aléatoire · restent affichés');
    expect(component.settingSummary('sound')).toBe('consigne.mp3');

    screen.values[2] = false;
    screen.values[7] = false;
    screen.values[8] = true;
    screen.values[9] = false;
    expect(component.settingSummary('behaviour')).toBe('ordre fixe · cachés après sélection');
    expect(component.settingSummary('next')).toBe('sans limite');
    expect(component.settingSummary('sound')).toBe('aucun');
  });

  it('plus de bouton « Visualiser » ni d\'ajout de case depuis le panneau', async () => {
    createComponent(makeStimuliGrid(1, 1, {0: cell()}));
    await fixture.whenStable();
    component.openStimuliData(0);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('Visualiser');
    expect(text).not.toContain('Ajouter une case à côté');
  });
});
