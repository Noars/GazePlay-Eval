import {Component, EventEmitter, inject, Input, OnChanges, OnDestroy, Output} from '@angular/core';
import {MatDialog} from '@angular/material/dialog';
import {firstValueFrom} from 'rxjs';
import {stimuliScreenValues} from '../../shared/screenModel';
import {cellHasMedia, isCellVisible, isEmptySlot, newStimuliCell} from '../../shared/stimuli-cells';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import {CropImageComponent} from '../crop-image/crop-image.component';
import {AutoSaveService} from '../../services/auto-save/auto-save.service';
import {FlashService} from '../../services/flash-message/flash.service';
import {MediaLibraryService, MediaType, StoredChosenMedia} from '../../core/media/media-library.service';
import {MediaValidationService} from '../../core/media/media-validation.service';
import {isSupportedMediaName, mediaAccept, mediaFormatsLabel} from '../../core/media/media-formats';
import {FilePickerComponent} from '../../shared/ui/file-picker/file-picker.component';
import {I18nService} from '../../core/i18n/i18n.service';
import {TranslatePipe} from '../../core/i18n/translate.pipe';

/**
 * Panneau de configuration d'une case de la grille de stimuli : affichage de la case,
 * réponse attendue, image (avec recadrage) et son.
 *
 * Pour un emplacement vide (case supprimée), le panneau ne propose que « Transformer en case ».
 *
 * « Afficher la case » vaut pour toute case, avec ou sans média (règles dans
 * `shared/stimuli-cells.ts`) : une case vide qui reçoit son premier média devient affichée ;
 * ensuite, ajouter ou retirer un média ne change plus son affichage. La réponse d'une case
 * non affichée n'est pas proposée mais reste enregistrée (exportée « mauvaise » dans le .zip).
 *
 * Les médias sont enregistrés dans IndexedDB dès leur sélection ; le remplacement ou la
 * suppression libère l'ancien média (supprimé seulement s'il n'est plus utilisé ailleurs).
 * Dans l'éditeur, cette libération est confiée au parent par `mediaReleased` : elle n'a lieu
 * qu'à la sortie de l'éditeur, pour que « Annuler » retrouve toujours le fichier.
 */
@Component({
  selector: 'app-config-stimuli',
  imports: [FilePickerComponent, TranslatePipe],
  templateUrl: './config-stimuli.component.html',
  standalone: true,
  styleUrl: './config-stimuli.component.css'
})
export class ConfigStimuliComponent implements OnChanges, OnDestroy {
  private readonly dialog = inject(MatDialog);
  private readonly media = inject(MediaLibraryService);
  private readonly validation = inject(MediaValidationService);
  private readonly saveAutoService = inject(AutoSaveService);
  private readonly flashService = inject(FlashService);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmService);

  @Input() data!: {
    cell: number,
    screen: { [key: number]: stimuliScreenValues },
    rows?: number,
    cols?: number,
  };

  /** Demande de fermeture du panneau (croix de l'en-tête). */
  @Output() closed = new EventEmitter<void>();

  /**
   * Média retiré de la case. S'il est écouté, le parent se charge de la libération (différée) ;
   * sinon le média est libéré immédiatement.
   */
  @Output() mediaReleased = new EventEmitter<{ref: string, type: MediaType}>();

  previewImage: string = '';
  previewSound: string = '';
  /** Lignes Image et Son dépliées (refermées quand une autre case est ouverte). */
  imageOpen = false;
  soundOpen = false;
  private shownCell: number | null = null;
  /** Opération en cours sur un média (désactive les boutons concernés). */
  busy: 'image' | 'sound' | 'crop' | null = null;
  /** Vrai si le média référencé est introuvable dans le stockage du navigateur. */
  missingImage = false;
  missingSound = false;

  readonly imageAccept = mediaAccept('image');
  readonly soundAccept = mediaAccept('sound');
  readonly imageFormats = mediaFormatsLabel('image');
  readonly soundFormats = mediaFormatsLabel('sound');

  /** Média déjà présent (sauvegarde, import) dans un format non lu par GazePlay-Learning. */
  get imageUnsupported(): boolean {
    return !!this.cell.imageName && !isSupportedMediaName(this.cell.imageName, 'image');
  }

  get soundUnsupported(): boolean {
    return !!this.cell.soundName && !isSupportedMediaName(this.cell.soundName, 'sound');
  }

  get cell(): stimuliScreenValues {
    return this.data.screen[this.data.cell];
  }

  async ngOnChanges() {
    if (this.data?.cell !== this.shownCell) {
      this.shownCell = this.data?.cell ?? null;
      this.imageOpen = false;
      this.soundOpen = false;
    }
    await this.checkCell();
  }

  /** Échap dans une ligne dépliée : la referme et rend le focus à son bouton. */
  closeMedia(kind: 'image' | 'sound'): void {
    if (kind === 'image') this.imageOpen = false; else this.soundOpen = false;
    setTimeout(() => document.getElementById(`cell-${kind}-toggle`)?.focus());
  }

  ngOnDestroy(): void {
    this.setImagePreview(null);
    this.setSoundPreview(null);
  }

  /** Résout les médias de la case depuis IndexedDB et prépare leurs aperçus. */
  async checkCell(): Promise<void> {
    const cellData = this.cell;
    if (!cellData) return;

    if (!(cellData.imageFile instanceof Blob) && (cellData.imageId || cellData.imageName)) {
      cellData.imageFile = undefined;
      const match = await this.media.resolve(cellData.imageId || cellData.imageName, 'image');
      if (match) {
        cellData.imageFile = match.file;
        cellData.imageId = match.id;
      }
    }
    this.missingImage = !!cellData.imageName && !(cellData.imageFile instanceof Blob);
    this.setImagePreview(cellData.imageFile instanceof Blob ? cellData.imageFile : null);

    if (!(cellData.soundFile instanceof Blob) && (cellData.soundId || cellData.soundName)) {
      cellData.soundFile = undefined;
      const match = await this.media.resolve(cellData.soundId || cellData.soundName, 'sound');
      if (match) {
        cellData.soundFile = match.file;
        cellData.soundId = match.id;
      }
    }
    this.missingSound = !!cellData.soundName && !(cellData.soundFile instanceof Blob);
    this.setSoundPreview(cellData.soundFile instanceof Blob ? cellData.soundFile : null);
  }

  setGoodAnswer(value: boolean): void {
    this.cell.goodAnswer = value;
  }

  /** Vrai si la case est affichée au participant. */
  get visible(): boolean {
    return isCellVisible(this.cell);
  }

  /** Affiche ou non la case ; sa réponse est conservée. */
  setVisible(value: boolean): void {
    this.cell.visible = value;
  }

  /** Vrai si l'emplacement est un emplacement vide (case supprimée) : seule action, en faire une case. */
  get emptySlot(): boolean {
    return isEmptySlot(this.cell);
  }

  /** « Transformer en case » : l'emplacement vide devient une case vide affichée, prête à configurer. */
  makeCase(): void {
    this.data.screen[this.data.cell] = newStimuliCell();
    this.saveAutoService.autoSave('stimuli');
    setTimeout(() => document.getElementById('configStimuliLabel')?.focus());
  }

  async deleteImage(): Promise<void> {
    const cell = this.cell;
    cell.visible = isCellVisible(cell);
    const ref = cell.imageId || cell.imageName;
    cell.imageId = '';
    cell.imageName = '';
    cell.imageFile = undefined;
    await this.releaseSafely(ref, 'image');
    await this.checkCell();
    this.saveAutoService.autoSave('stimuli');
  }

  async deleteSound(): Promise<void> {
    const cell = this.cell;
    cell.visible = isCellVisible(cell);
    const ref = cell.soundId || cell.soundName;
    cell.soundId = '';
    cell.soundName = '';
    cell.soundFile = undefined;
    await this.releaseSafely(ref, 'sound');
    await this.checkCell();
    this.saveAutoService.autoSave('stimuli');
  }

  /** « Vider la case » : demande toujours une confirmation avant de vider la case. */
  async requestClear(): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: this.i18n.t('cell.clear.title', {n: this.data.cell + 1}),
      message: this.i18n.t('cell.clear.message'),
      confirmLabel: this.i18n.t('cell.clear'),
      tone: 'danger',
    });
    if (confirmed) await this.deleteCell();
  }

  /** Retire l'image et le son de la case (la case reste en place et garde son affichage). */
  async deleteCell(): Promise<void> {
    const cell = this.cell;
    const imageRef = cell.imageId || cell.imageName;
    const soundRef = cell.soundId || cell.soundName;

    this.data.screen[this.data.cell] = {
      imageId: '',
      imageName: '',
      imageFile: undefined,
      soundId: '',
      soundName: '',
      soundFile: undefined,
      goodAnswer: false,
      visible: isCellVisible(cell),
    };

    await this.releaseSafely(imageRef, 'image');
    await this.releaseSafely(soundRef, 'sound');
    await this.checkCell();
    this.saveAutoService.autoSave('stimuli');
  }

  public saveProgress(): void {
    this.saveAutoService.autoSave('stimuli');
  }

  /** Ferme le panneau de la case (croix). */
  finish(): void {
    this.saveProgress();
    this.closed.emit();
  }

  async getImageFile(event: Event | File) {
    const file = this.fileFrom(event);
    if (!file || !await this.isAccepted(file, 'image')) return;
    await this.replaceMedia(file, 'image');
  }

  async getSoundFile(event: Event | File) {
    const file = this.fileFrom(event);
    if (!file || !await this.isAccepted(file, 'sound')) return;
    await this.replaceMedia(file, 'sound');
  }

  /** Contrôle le fichier choisi ; s'il est refusé, le message s'affiche et la case ne change pas. */
  private async isAccepted(file: File, type: MediaType): Promise<boolean> {
    const rejection = await this.validation.rejectionMessage(file, type);
    if (rejection) this.flashService.show('error', rejection);
    return !rejection;
  }

  /**
   * Ouvre l'outil de recadrage. L'image recadrée est enregistrée comme un **nouveau**
   * fichier (ex. `photo-recadree.png`), pour ne pas modifier l'original éventuellement
   * utilisé par d'autres cases ; l'ancienne référence est libérée.
   */
  async cropImage(): Promise<void> {
    const original = this.cell.imageFile;
    if (!(original instanceof Blob)) return;

    const dialogRef = this.dialog.open(CropImageComponent, {
      data: {image: original},
      panelClass: ['gp-dialog-panel', 'gp-dialog-panel--wide'],
      disableClose: true,
      ariaLabelledBy: 'crop-title',
    });
    const result: File | Blob | null | undefined = await firstValueFrom(dialogRef.afterClosed());
    if (!result) return;

    const baseName = (this.cell.imageName || 'image').replace(/\.[^.]+$/, '');
    const cropped = new File([result], `${baseName}-recadree.png`, {type: 'image/png'});

    this.busy = 'crop';
    try {
      const previousRef = this.cell.imageId || this.cell.imageName;
      const stored = await this.media.storeAsNew(cropped, 'image');
      const file = stored.fileName === cropped.name ? cropped : new File([cropped], stored.fileName, {type: 'image/png'});
      this.cell.imageName = stored.fileName;
      this.cell.imageId = stored.id;
      this.cell.imageFile = file;
      this.setImagePreview(file);
      await this.releaseSafely(previousRef, 'image');
      this.saveAutoService.autoSave('stimuli');
    } catch (error) {
      console.error('Recadrage non enregistré :', error);
      this.flashService.show('error', this.i18n.t('cell.cropError'));
    } finally {
      this.busy = null;
    }
  }

  private async replaceMedia(file: File, type: 'image' | 'sound'): Promise<void> {
    const cell = this.cell;
    const previousRef = type === 'image' ? (cell.imageId || cell.imageName) : (cell.soundId || cell.soundName);
    const hadMedia = cellHasMedia(cell);
    this.busy = type;
    try {
      // Même fichier choisi à nouveau pour cette case : son contenu est remplacé sans ajouter
      // de référence. La case garde la copie du navigateur, et non le fichier choisi (lien
      // vers le disque, illisible si le fichier est ensuite déplacé).
      const stored: StoredChosenMedia = await this.media.storeChosen(file, type, previousRef);
      const id = stored.id;
      if (type === 'image') {
        cell.imageName = stored.fileName;
        cell.imageId = id;
        cell.imageFile = stored.file;
        this.missingImage = false;
        this.setImagePreview(stored.file);
      } else {
        cell.soundName = stored.fileName;
        cell.soundId = id;
        cell.soundFile = stored.file;
        this.missingSound = false;
        this.setSoundPreview(stored.file);
      }
      // Premier média d'une case vide : elle devient affichée. Une case qui avait déjà
      // un média garde son affichage.
      if (!hadMedia) cell.visible = true;
      if (previousRef && previousRef !== id) {
        await this.releaseSafely(previousRef, type);
      }
    } catch (error) {
      console.error('Enregistrement du média impossible :', error);
      this.flashService.show('error', this.i18n.t('editor.error.fileSave', {name: file.name}));
    } finally {
      this.busy = null;
    }
  }

  private async releaseSafely(ref: string | undefined, type: MediaType): Promise<void> {
    if (!ref) return;
    if (this.mediaReleased.observed) {
      this.mediaReleased.emit({ref, type});
      return;
    }
    try {
      await this.media.release(ref, type);
    } catch (error) {
      console.warn('Libération de média ignorée :', error);
    }
  }

  private fileFrom(event: Event | File): File | undefined {
    if (event instanceof File) return event;
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (input) input.value = '';
    return file;
  }

  private setImagePreview(file: Blob | null): void {
    if (this.previewImage) URL.revokeObjectURL(this.previewImage);
    this.previewImage = file ? URL.createObjectURL(file) : '';
  }

  private setSoundPreview(file: Blob | null): void {
    if (this.previewSound) URL.revokeObjectURL(this.previewSound);
    this.previewSound = file ? URL.createObjectURL(file) : '';
  }
}
