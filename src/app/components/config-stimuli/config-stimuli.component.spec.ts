import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MatDialog} from '@angular/material/dialog';
import {of} from 'rxjs';
import {ConfigStimuliComponent} from './config-stimuli.component';
import {IndexedDBService} from '../../services/indexedDB/indexed-db.service';
import {SaveService} from '../../services/save/save.service';
import {AutoSaveService} from '../../services/auto-save/auto-save.service';
import {FlashService} from '../../services/flash-message/flash.service';
import {MediaCleanupService} from '../../core/media/media-cleanup.service';
import {emptyReferences, MediaReferences} from '../../core/media/media-references';
import {MediaValidationService} from '../../core/media/media-validation.service';
import {stimuliScreenValues} from '../../shared/screenModel';
import type {Mocked} from 'vitest';
import {createSpyObj} from '../../testing/spy-obj';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';

function makeCell(overrides: Partial<stimuliScreenValues> = {}): stimuliScreenValues {
  return {
    imageName: '', imageFile: undefined, imageId: '',
    soundName: '', soundFile: undefined, soundId: '',
    goodAnswer: false,
    ...overrides
  };
}

describe('ConfigStimuliComponent', () => {
  let component: ConfigStimuliComponent;
  let fixture: ComponentFixture<ConfigStimuliComponent>;
  let dialogSpy: Mocked<MatDialog>;
  let idbServiceSpy: Mocked<IndexedDBService>;
  let saveServiceSpy: Mocked<SaveService>;
  let autoSaveSpy: Mocked<AutoSaveService>;
  let flashSpy: Mocked<FlashService>;
  let cleanupSpy: Mocked<MediaCleanupService>;
  let references: MediaReferences;
  let validationSpy: Mocked<MediaValidationService>;

  beforeEach(async () => {
    validationSpy = createSpyObj('MediaValidationService', ['rejectionMessage']);
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve(null));
    dialogSpy = createSpyObj('MatDialog', ['open']);
    idbServiceSpy = createSpyObj('IndexedDBService', ['getFile', 'addFile', 'updateFile', 'deleteFile', 'getAllFiles', 'incrementRef', 'releaseFile']);
    saveServiceSpy = createSpyObj('SaveService', ['getEvalName']);
    autoSaveSpy = createSpyObj('AutoSaveService', ['autoSave']);
    flashSpy = createSpyObj('FlashService', ['show']);
    cleanupSpy = createSpyObj('MediaCleanupService', ['collectAllReferences']);
    references = emptyReferences();
    cleanupSpy.collectAllReferences.mockImplementation(() => references);

    idbServiceSpy.getFile.mockReturnValue(Promise.reject(new Error('not found')));
    idbServiceSpy.addFile.mockReturnValue(Promise.resolve());
    idbServiceSpy.updateFile.mockReturnValue(Promise.resolve());
    idbServiceSpy.deleteFile.mockReturnValue(Promise.resolve());
    idbServiceSpy.getAllFiles.mockReturnValue(Promise.resolve([]));
    idbServiceSpy.incrementRef.mockReturnValue(Promise.resolve());
    idbServiceSpy.releaseFile.mockReturnValue(Promise.resolve());
    saveServiceSpy.getEvalName.mockReturnValue('TestProject');
    dialogSpy.open.mockReturnValue({afterClosed: () => of(null)} as any);

    await TestBed.configureTestingModule({
      imports: [ConfigStimuliComponent],
      providers: [
        {provide: MatDialog, useValue: dialogSpy},
        {provide: IndexedDBService, useValue: idbServiceSpy},
        {provide: SaveService, useValue: saveServiceSpy},
        {provide: AutoSaveService, useValue: autoSaveSpy},
        {provide: FlashService, useValue: flashSpy},
        {provide: MediaCleanupService, useValue: cleanupSpy},
        {provide: MediaValidationService, useValue: validationSpy},
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ConfigStimuliComponent);
    component = fixture.componentInstance;

    component.data = {cell: 0, screen: {0: makeCell()}, cols: 2};
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    fixture.detectChanges();
  });

  it('devrait être créé', () => {
    expect(component).toBeTruthy();
  });

  it('emplacement vide → seulement « Transformer en case », qui en fait une case vide affichée', async () => {
    component.data = {cell: 0, screen: {0: makeCell({visible: false, emptySlot: true})}, cols: 2};
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Emplacement vide');
    expect(root.querySelector('input[name="cell-visible"]')).toBeNull();
    expect(root.querySelector('app-file-picker')).toBeNull();
    const buttons = Array.from(root.querySelectorAll('.inspector__footer button') as NodeListOf<HTMLButtonElement>);
    expect(buttons.map(b => b.textContent?.trim())).toStrictEqual(['Transformer en case']);

    buttons[0].click();
    fixture.detectChanges();

    expect(component.data.screen[0]).toMatchObject({visible: true, imageName: '', soundName: '', goodAnswer: false});
    expect('emptySlot' in component.data.screen[0]).toBe(false);
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
    expect(root.querySelector('input[name="cell-visible"]')).not.toBeNull();
  });

  it('getImageFile — fichier refusé → message, rien d\'enregistré, image actuelle conservée', async () => {
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve('refusé'));
    component.data.screen[0] = makeCell({imageName: 'avant.png', imageId: 'TestProject/avant.png'});

    await component.getImageFile(new File(['x'], 'papillon.svg'));

    expect(validationSpy.rejectionMessage).toHaveBeenCalledWith(expect.any(File), 'image');
    expect(flashSpy.show).toHaveBeenCalledExactlyOnceWith('error', 'refusé');
    expect(idbServiceSpy.addFile).not.toHaveBeenCalled();
    expect(component.data.screen[0].imageName).toBe('avant.png');
  });

  it('getSoundFile — fichier refusé → message, rien d\'enregistré, son actuel conservé', async () => {
    validationSpy.rejectionMessage.mockReturnValue(Promise.resolve('refusé'));
    component.data.screen[0] = makeCell({soundName: 'avant.mp3', soundId: 'TestProject/avant.mp3'});

    await component.getSoundFile(new File(['x'], 'son.m4a'));

    expect(validationSpy.rejectionMessage).toHaveBeenCalledWith(expect.any(File), 'sound');
    expect(flashSpy.show).toHaveBeenCalledExactlyOnceWith('error', 'refusé');
    expect(idbServiceSpy.addFile).not.toHaveBeenCalled();
    expect(component.data.screen[0].soundName).toBe('avant.mp3');
  });

  it('sélecteurs limités aux formats acceptés, formats affichés', () => {
    component.imageOpen = true;
    component.soundOpen = true;
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('input[type="file"]');
    expect(inputs[0].getAttribute('accept')).toBe('.png,.jpg,.jpeg,.gif,.bmp');
    expect(inputs[1].getAttribute('accept')).toBe('.mp3,.wav,.aif,.aiff');
    expect(fixture.nativeElement.textContent).toContain('PNG, JPG, JPEG, GIF, BMP');
    expect(fixture.nativeElement.textContent).toContain('MP3, WAV, AIF, AIFF');
  });

  it('média déjà présent dans un format incompatible → signalé dans le panneau', () => {
    component.data.screen[0] = makeCell({imageName: 'papillon.svg', soundName: 'son.m4a'});
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(component.imageUnsupported).toBe(true);
    expect(component.soundUnsupported).toBe(true);
    const warnings = fixture.nativeElement.querySelectorAll('.inspector__warning');
    expect([...warnings].map((w: any) => w.textContent).join(' ')).toContain('papillon.svg');
    expect([...warnings].map((w: any) => w.textContent).join(' ')).toContain('son.m4a');
  });

  it('affiche la position de la case et un titre focalisable', () => {
    const title: HTMLElement = fixture.nativeElement.querySelector('#configStimuliLabel');
    expect(title.textContent).toContain('Case 1');
    expect(title.textContent).toContain('ligne 1, colonne 1');
    expect(title.getAttribute('tabindex')).toBe('-1');
  });

  it("dans l'éditeur (mediaReleased écouté) → la libération est confiée au parent, rien n'est supprimé ici", async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png', soundId: 'TestProject/snd.mp3', soundName: 'snd.mp3'});
    const released: {ref: string, type: string}[] = [];
    component.mediaReleased.subscribe(event => released.push(event));

    await component.deleteCell();

    expect(released).toStrictEqual([{ref: 'TestProject/img.png', type: 'image'}, {ref: 'TestProject/snd.mp3', type: 'sound'}]);
    expect(idbServiceSpy.releaseFile).not.toHaveBeenCalled();
    expect(idbServiceSpy.deleteFile).not.toHaveBeenCalled();
  });

  // ─── checkCell ────────────────────────────────────────────────────────────

  it('checkCell — imageFile déjà un Blob → aperçu sans appel IDB', async () => {
    component.data.screen[0].imageFile = new Blob(['img'], {type: 'image/png'}) as File;
    idbServiceSpy.getFile.mockClear();

    await component.checkCell();

    expect(idbServiceSpy.getFile).not.toHaveBeenCalled();
    expect(component.previewImage).toBe('blob:fake-url');
  });

  it('checkCell — imageId sans fichier en mémoire → résolu depuis l\'IDB', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File(['img'], 'img.png', {type: 'image/png'}), type: 'image', lastEdit: new Date(), refCount: 1
    }));

    await component.checkCell();

    expect(component.data.screen[0].imageFile).toBeTruthy();
    expect(component.previewImage).toBe('blob:fake-url');
    expect(component.missingImage).toBe(false);
  });

  it('checkCell — son stocké sous forme de Blob → converti en File', async () => {
    component.data.screen[0] = makeCell({soundId: 'TestProject/snd.mp3', soundName: 'snd.mp3'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/snd.mp3', file: new Blob(['snd'], {type: 'audio/mpeg'}), type: 'sound', lastEdit: new Date(), refCount: 1
    }));

    await component.checkCell();

    expect(component.data.screen[0].soundFile instanceof File).toBe(true);
    expect(component.previewSound).toBe('blob:fake-url');
  });

  it('checkCell — média introuvable → avertissement « introuvable »', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/missing.png', imageName: 'missing.png'});

    await component.checkCell();
    fixture.detectChanges();

    expect(component.previewImage).toBe('');
    expect(component.missingImage).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('missing.png');
  });

  it('checkCell — repli par nom de fichier quand l\'identifiant ne correspond pas', async () => {
    component.data.screen[0] = makeCell({imageId: 'AutreNom/img.png', imageName: 'img.png'});
    idbServiceSpy.getAllFiles.mockReturnValue(Promise.resolve([
      {id: 'Ancien/img.png', file: new File(['img'], 'img.png'), type: 'image' as const, lastEdit: new Date(), refCount: 1}
    ]));

    await component.checkCell();

    expect(component.data.screen[0].imageId).toBe('Ancien/img.png');
  });

  // ─── Réponse ──────────────────────────────────────────────────────────────

  it('réponse — deux boutons radio nommés, état suivi par la case', () => {
    component.data.screen[0] = makeCell({visible: true});
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const good = el.querySelector<HTMLInputElement>('#cell-answer-good')!;
    const wrong = el.querySelector<HTMLInputElement>('#cell-answer-wrong')!;
    const group = good.closest('[role="radiogroup"]')!;

    expect(el.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent).toContain('Réponse');
    expect(el.querySelector('label[for="cell-answer-good"]')?.textContent).toContain('Bonne réponse');
    expect(el.querySelector('label[for="cell-answer-wrong"]')?.textContent).toContain('Mauvaise réponse');
    expect(wrong.checked).toBe(true);

    good.click();
    fixture.detectChanges();

    expect(component.data.screen[0].goodAnswer).toBe(true);
    expect(good.checked).toBe(true);
    expect(wrong.checked).toBe(false);
  });

  it('setGoodAnswer → met à jour la case', () => {
    component.setGoodAnswer(true);
    expect(component.data.screen[0].goodAnswer).toBe(true);
  });

  // ─── Suppression ──────────────────────────────────────────────────────────

  it('deleteImage → vide la case et sauvegarde', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});

    await component.deleteImage();

    expect(component.data.screen[0].imageId).toBe('');
    expect(component.data.screen[0].imageName).toBe('');
    expect(component.data.screen[0].imageFile).toBeUndefined();
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  it('deleteImage — média partagé (refCount 2) → une référence libérée, fichier conservé', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File([''], 'img.png'), type: 'image', lastEdit: new Date(), refCount: 2
    }));

    await component.deleteImage();

    expect(idbServiceSpy.releaseFile).toHaveBeenCalledWith('TestProject/img.png');
    expect(idbServiceSpy.deleteFile).not.toHaveBeenCalled();
  });

  it('deleteImage — dernière référence et plus utilisé ailleurs → fichier supprimé', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File([''], 'img.png'), type: 'image', lastEdit: new Date(), refCount: 1
    }));

    await component.deleteImage();

    expect(idbServiceSpy.deleteFile).toHaveBeenCalledWith('TestProject/img.png');
  });

  it('deleteImage — dernière référence mais encore utilisé par une sauvegarde → fichier conservé', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/img.png', file: new File([''], 'img.png'), type: 'image', lastEdit: new Date(), refCount: 1
    }));
    references.ids.add('TestProject/img.png');

    await component.deleteImage();

    expect(idbServiceSpy.deleteFile).not.toHaveBeenCalled();
    expect(idbServiceSpy.releaseFile).not.toHaveBeenCalled();
  });

  it('deleteSound → vide le son et sauvegarde', async () => {
    component.data.screen[0] = makeCell({soundId: 'TestProject/snd.mp3', soundName: 'snd.mp3'});

    await component.deleteSound();

    expect(component.data.screen[0].soundId).toBe('');
    expect(component.data.screen[0].soundName).toBe('');
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  it('deleteImage — case sans média → aucune opération IDB', async () => {
    await component.deleteImage();
    expect(idbServiceSpy.releaseFile).not.toHaveBeenCalled();
    expect(idbServiceSpy.deleteFile).not.toHaveBeenCalled();
  });

  it('deleteCell → vide image, son et réponse, libère les deux médias', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', soundId: 'TestProject/snd.mp3', goodAnswer: true});
    idbServiceSpy.getFile.mockImplementation((id: string) => Promise.resolve({
      id, file: new File([''], 'f'), type: id.includes('mp3') ? 'sound' : 'image', lastEdit: new Date(), refCount: 2
    } as any));

    await component.deleteCell();

    const cell = component.data.screen[0];
    expect(cell.imageId).toBe('');
    expect(cell.soundId).toBe('');
    expect(cell.goodAnswer).toBe(false);
    expect(idbServiceSpy.releaseFile).toHaveBeenCalledWith('TestProject/img.png');
    expect(idbServiceSpy.releaseFile).toHaveBeenCalledWith('TestProject/snd.mp3');
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  // ─── Ajout / remplacement ─────────────────────────────────────────────────

  it('getImageFile — nouveau fichier → enregistré sous "<eval>/<nom>", la case garde la copie du navigateur', async () => {
    const file = new File(['img'], 'photo.png', {type: 'image/png'});
    const copy = new File(['img'], 'photo.png', {type: 'image/png'});
    idbServiceSpy.getFile.mockImplementation((id: string) => id === 'TestProject/photo.png'
      ? Promise.resolve({id, file: copy, type: 'image', lastEdit: new Date(), refCount: 1})
      : Promise.reject(new Error('not found')));

    await component.getImageFile(file);

    expect(idbServiceSpy.addFile).toHaveBeenCalledWith('TestProject/photo.png', file, 'image');
    expect(component.data.screen[0].imageName).toBe('photo.png');
    expect(component.data.screen[0].imageId).toBe('TestProject/photo.png');
    // Le fichier choisi n'est qu'un lien vers le disque (illisible s'il est déplacé ensuite).
    expect(component.data.screen[0].imageFile).toBe(copy);
    expect(URL.createObjectURL).toHaveBeenLastCalledWith(copy);
  });

  it('getSoundFile — la case garde la copie du navigateur, et non le fichier choisi', async () => {
    const copy = new File(['snd'], 'son.mp3', {type: 'audio/mpeg'});
    idbServiceSpy.getFile.mockImplementation((id: string) => id === 'TestProject/son.mp3'
      ? Promise.resolve({id, file: copy, type: 'sound', lastEdit: new Date(), refCount: 1})
      : Promise.reject(new Error('not found')));

    await component.getSoundFile(new File(['snd'], 'son.mp3', {type: 'audio/mpeg'}));

    expect(component.data.screen[0].soundFile).toBe(copy);
  });

  it('getImageFile — accepte aussi un événement de champ fichier', async () => {
    const file = new File(['img'], 'photo.png', {type: 'image/png'});
    const input = {files: [file], value: 'C:\\fakepath\\photo.png'};

    await component.getImageFile({target: input} as unknown as Event);

    expect(component.data.screen[0].imageName).toBe('photo.png');
    expect(input.value).toBe('');
  });

  it('getImageFile — même nom et même contenu déjà présents → une référence ajoutée', async () => {
    idbServiceSpy.addFile.mockReturnValue(Promise.reject(new Error('exists')));
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/photo.png', file: new File(['img'], 'photo.png'), type: 'image', lastEdit: new Date(), refCount: 1
    }));

    await component.getImageFile(new File(['img'], 'photo.png'));

    expect(idbServiceSpy.incrementRef).toHaveBeenCalledWith('TestProject/photo.png');
    expect(component.data.screen[0].imageName).toBe('photo.png');
  });

  it('getImageFile — même nom mais autre contenu déjà présent → enregistré sous « photo-1.png »', async () => {
    idbServiceSpy.addFile.mockImplementation((id: string) => id === 'TestProject/photo.png'
      ? Promise.reject(new Error('exists')) : Promise.resolve());
    idbServiceSpy.getFile.mockImplementation((id: string) => Promise.resolve(id === 'TestProject/photo.png'
      ? {id, file: new File(['ancienne'], 'photo.png'), type: 'image' as const, lastEdit: new Date(), refCount: 1}
      : {id, file: new File(['nouvelle'], 'photo-1.png'), type: 'image' as const, lastEdit: new Date(), refCount: 1}));

    await component.getImageFile(new File(['nouvelle'], 'photo.png'));

    expect(idbServiceSpy.incrementRef).not.toHaveBeenCalled();
    expect(idbServiceSpy.updateFile).not.toHaveBeenCalled();
    expect(component.data.screen[0].imageName).toBe('photo-1.png');
    expect(component.data.screen[0].imageId).toBe('TestProject/photo-1.png');
    expect(await component.data.screen[0].imageFile!.text()).toBe('nouvelle');
  });

  it('getImageFile — remplace une image → l\'ancienne est libérée', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/old.png', imageName: 'old.png'});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/old.png', file: new File([''], 'old.png'), type: 'image', lastEdit: new Date(), refCount: 2
    }));

    await component.getImageFile(new File(['img'], 'new.png'));

    expect(idbServiceSpy.releaseFile).toHaveBeenCalledWith('TestProject/old.png');
    expect(component.data.screen[0].imageId).toBe('TestProject/new.png');
  });

  it('getImageFile — même fichier choisi à nouveau → contenu remplacé, compteur inchangé', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/photo.png', imageName: 'photo.png'});
    const file = new File(['v2'], 'photo.png', {type: 'image/png'});

    await component.getImageFile(file);

    expect(idbServiceSpy.updateFile).toHaveBeenCalledWith('TestProject/photo.png', file, 'image');
    expect(idbServiceSpy.addFile).not.toHaveBeenCalled();
    expect(idbServiceSpy.incrementRef).not.toHaveBeenCalled();
    expect(idbServiceSpy.releaseFile).not.toHaveBeenCalled();
  });

  it('getImageFile — échec d\'enregistrement → message d\'erreur, case inchangée', async () => {
    idbServiceSpy.addFile.mockReturnValue(Promise.reject(new Error('quota')));
    idbServiceSpy.incrementRef.mockReturnValue(Promise.reject(new Error('introuvable')));

    await component.getImageFile(new File(['img'], 'photo.png'));

    expect(flashSpy.show).toHaveBeenCalledWith('error', expect.stringMatching('photo.png'));
    expect(component.data.screen[0].imageName).toBe('');
    expect(component.busy).toBeNull();
  });

  it('getSoundFile — nouveau son → enregistré et prévisualisé', async () => {
    const file = new File(['snd'], 'son.mp3', {type: 'audio/mpeg'});

    await component.getSoundFile(file);

    expect(idbServiceSpy.addFile).toHaveBeenCalledWith('TestProject/son.mp3', file, 'sound');
    expect(component.data.screen[0].soundId).toBe('TestProject/son.mp3');
    expect(component.previewSound).toBe('blob:fake-url');
  });

  it('getSoundFile — aucun fichier → rien ne se passe', async () => {
    await component.getSoundFile({target: {files: [], value: ''}} as unknown as Event);
    expect(idbServiceSpy.addFile).not.toHaveBeenCalled();
  });

  // ─── Recadrage ────────────────────────────────────────────────────────────

  it('cropImage — résultat → enregistré comme nouveau fichier, ancienne référence libérée', async () => {
    const original = new File(['original'], 'chat.jpg', {type: 'image/jpeg'});
    component.data.screen[0] = makeCell({imageId: 'TestProject/chat.jpg', imageName: 'chat.jpg', imageFile: original});
    idbServiceSpy.getFile.mockReturnValue(Promise.resolve({
      id: 'TestProject/chat.jpg', file: original, type: 'image', lastEdit: new Date(), refCount: 2
    }));
    dialogSpy.open.mockReturnValue({afterClosed: () => of(new Blob(['cropped'], {type: 'image/png'}))} as any);

    await component.cropImage();

    const cell = component.data.screen[0];
    expect(cell.imageName).toBe('chat-recadree.png');
    expect(cell.imageId).toBe('TestProject/chat-recadree.png');
    expect(idbServiceSpy.addFile).toHaveBeenCalledWith('TestProject/chat-recadree.png', expect.any(File), 'image');
    expect(idbServiceSpy.releaseFile).toHaveBeenCalledWith('TestProject/chat.jpg');
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  it('cropImage — nom recadré déjà pris → suffixe numérique', async () => {
    component.data.screen[0] = makeCell({imageName: 'chat.jpg', imageFile: new File(['o'], 'chat.jpg')});
    idbServiceSpy.addFile.mockImplementation((id: string) => id === 'TestProject/chat-recadree.png'
      ? Promise.reject(new Error('exists')) : Promise.resolve());
    dialogSpy.open.mockReturnValue({afterClosed: () => of(new Blob(['c']))} as any);

    await component.cropImage();

    expect(component.data.screen[0].imageName).toBe('chat-recadree-1.png');
  });

  it('cropImage — fenêtre annulée → image inchangée', async () => {
    const original = new File(['original'], 'orig.png');
    component.data.screen[0] = makeCell({imageName: 'orig.png', imageFile: original});

    await component.cropImage();

    expect(component.data.screen[0].imageFile).toBe(original);
    expect(idbServiceSpy.addFile).not.toHaveBeenCalled();
  });

  // ─── Fermeture ────────────────────────────────────────────────────────────

  it('finish → sauvegarde puis émet closed', () => {
    const closed = vi.spyOn(component.closed, 'emit').mockImplementation(() => undefined);
    component.finish();
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
    expect(closed).toHaveBeenCalled();
  });

  it('saveProgress → autoSave(\'stimuli\')', () => {
    component.saveProgress();
    expect(autoSaveSpy.autoSave).toHaveBeenCalledWith('stimuli');
  });

  // ─── Affichage de la case ───────────────────────────────────────────────────

  const yes = () => fixture.nativeElement.querySelector('#cell-visible-yes') as HTMLInputElement;
  const no = () => fixture.nativeElement.querySelector('#cell-visible-no') as HTMLInputElement;

  it('« Afficher la case » → titre et deux boutons Oui / Non nommés, sans texte d\'aide', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const group = yes().closest('[role="radiogroup"]')!;
    expect(el.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent?.trim()).toBe('Afficher la case');
    expect(el.querySelector('label[for="cell-visible-yes"]')?.textContent?.trim()).toBe('Oui');
    expect(el.querySelector('label[for="cell-visible-no"]')?.textContent?.trim()).toBe('Non');
    expect(group.querySelector('.gp-setting__hint')).toBeNull();
  });

  it('case vide → sur Non, sans choix de réponse', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    expect(no().checked).toBe(true);
    expect(fixture.nativeElement.querySelector('#cell-answer-good')).toBeNull();
  });

  it('« Oui » affiche la case et propose la réponse ; « Non » la masque en conservant la réponse', () => {
    yes().click();
    fixture.detectChanges();
    expect(component.data.screen[0].visible).toBe(true);
    const good = fixture.nativeElement.querySelector('#cell-answer-good') as HTMLInputElement;
    good.click();
    fixture.detectChanges();
    expect(component.data.screen[0].goodAnswer).toBe(true);

    no().click();
    fixture.detectChanges();
    expect(component.data.screen[0]).toMatchObject({visible: false, goodAnswer: true});
    expect(fixture.nativeElement.querySelector('#cell-answer-good')).toBeNull();
  });

  it('case avec une image ou un son → la question est posée aussi, et « Non » la masque', () => {
    component.data.screen[0] = makeCell({soundName: 'chant.mp3', visible: true});
    fixture.detectChanges();
    expect(yes().checked).toBe(true);
    expect(fixture.nativeElement.querySelector('#cell-answer-good')).not.toBeNull();

    no().click();
    fixture.detectChanges();
    expect(component.data.screen[0]).toMatchObject({soundName: 'chant.mp3', visible: false});
    expect(fixture.nativeElement.querySelector('#cell-answer-good')).toBeNull();
  });

  it('premier média d\'une case vide → la case passe à « Oui »', async () => {
    await component.getImageFile(new File(['img'], 'photo.png', {type: 'image/png'}));
    expect(component.data.screen[0].visible).toBe(true);

    component.data = {cell: 0, screen: {0: makeCell()}, cols: 2};
    await component.getSoundFile(new File(['snd'], 'son.mp3', {type: 'audio/mpeg'}));
    expect(component.data.screen[0].visible).toBe(true);
  });

  it('case masquée qui a déjà un média → ajouter ou remplacer un média la laisse masquée', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png', visible: false});
    await component.getSoundFile(new File(['snd'], 'son.mp3', {type: 'audio/mpeg'}));
    expect(component.data.screen[0]).toMatchObject({soundName: 'son.mp3', visible: false});

    await component.getImageFile(new File(['img'], 'photo.png', {type: 'image/png'}));
    expect(component.data.screen[0]).toMatchObject({imageName: 'photo.png', visible: false});
  });

  it('image retirée ou case vidée → l\'affichage de la case ne change pas', async () => {
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png'});
    await component.deleteImage();
    expect(component.data.screen[0].visible).toBe(true);

    component.data.screen[0] = makeCell({soundId: 'TestProject/snd.mp3', soundName: 'snd.mp3'});
    await component.deleteCell();
    expect(component.data.screen[0].visible).toBe(true);

    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png', visible: false});
    await component.deleteImage();
    expect(component.data.screen[0].visible).toBe(false);
  });

  it('case vidée alors qu\'elle était vide et non affichée → reste non affichée', async () => {
    await component.deleteCell();
    expect(component.data.screen[0].visible).toBe(false);
  });

  // ─── Image et son repliables ───────────────────────────────────────────────

  it('Image et Son → lignes fermées par défaut : miniature ou icône, nom du fichier ou « aucune/aucun »', () => {
    component.data.screen[0] = makeCell({soundName: 'chant.mp3', visible: true});
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const image = el.querySelector<HTMLButtonElement>('#cell-image-toggle')!;
    const sound = el.querySelector<HTMLButtonElement>('#cell-sound-toggle')!;

    expect(image.getAttribute('aria-expanded')).toBe('false');
    expect(sound.getAttribute('aria-expanded')).toBe('false');
    expect(image.textContent?.replace(/\s+/g, ' ').trim()).toBe('Image : aucune');
    expect(sound.textContent?.replace(/\s+/g, ' ').trim()).toBe('Son : chant.mp3');
    expect(el.querySelector('input[type="file"]')).toBeNull();
  });

  it('clic sur une ligne → détail déplié en dessous (région nommée), nouveau clic → replié', () => {
    const el: HTMLElement = fixture.nativeElement;
    const image = el.querySelector<HTMLButtonElement>('#cell-image-toggle')!;

    image.click();
    fixture.detectChanges();
    expect(image.getAttribute('aria-expanded')).toBe('true');
    expect(image.getAttribute('aria-controls')).toBe('cell-image-panel');
    const panel = el.querySelector('#cell-image-panel')!;
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.getAttribute('aria-labelledby')).toBe('cell-image-toggle');
    expect(panel.querySelector('input[type="file"]')).not.toBeNull();
    expect(el.querySelector('#cell-sound-panel')).toBeNull();

    image.click();
    fixture.detectChanges();
    expect(el.querySelector('#cell-image-panel')).toBeNull();
  });

  it('Échap dans une ligne dépliée → la referme et rend le focus à son bouton', async () => {
    vi.useFakeTimers();
    try {
      component.soundOpen = true;
      fixture.detectChanges();
      fixture.nativeElement.querySelector('#cell-sound-panel')
        .dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      fixture.detectChanges();
      vi.runAllTimers();

      expect(component.soundOpen).toBe(false);
      expect(document.activeElement?.id).toBe('cell-sound-toggle');
    } finally {
      vi.useRealTimers();
    }
  });

  it('autre case ouverte → lignes repliées ; même case → état conservé', async () => {
    await component.ngOnChanges();
    component.imageOpen = true;
    component.soundOpen = true;
    await component.ngOnChanges();
    expect(component.imageOpen).toBe(true);

    component.data = {cell: 1, screen: {0: makeCell(), 1: makeCell()}, cols: 2};
    await component.ngOnChanges();
    expect(component.imageOpen).toBe(false);
    expect(component.soundOpen).toBe(false);
  });

  it('média incompatible → signalé même ligne repliée', () => {
    component.data.screen[0] = makeCell({imageName: 'papillon.svg'});
    fixture.detectChanges();
    expect(component.imageOpen).toBe(false);
    expect(fixture.nativeElement.querySelector('.inspector__warning')?.textContent).toContain('papillon.svg');
  });

  // ─── Pied du panneau ────────────────────────────────────────────────────────

  it('pied du panneau : seulement « Vider la case » (rouge), plus de bouton « Terminer »', () => {
    component.data.screen[0] = makeCell({imageName: 'img.png', visible: true});
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.inspector__footer button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent?.trim()).toBe('Vider la case');
    expect(buttons[0].classList).toContain('gp-btn--danger');
  });

  it('« Vider la case » → confirmation demandée ; annulée → case inchangée', async () => {
    const confirm = vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(false);
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png', goodAnswer: true, visible: true});

    await component.requestClear();

    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({title: 'Vider la case 1 ?', tone: 'danger'}));
    expect(component.data.screen[0]).toMatchObject({imageName: 'img.png', goodAnswer: true});
    expect(idbServiceSpy.releaseFile).not.toHaveBeenCalled();
  });

  it('« Vider la case » confirmé → la case est vidée', async () => {
    vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(true);
    component.data.screen[0] = makeCell({imageId: 'TestProject/img.png', imageName: 'img.png', goodAnswer: true, visible: true});

    await component.requestClear();

    expect(component.data.screen[0]).toMatchObject({imageName: '', goodAnswer: false, visible: true});
  });
});
