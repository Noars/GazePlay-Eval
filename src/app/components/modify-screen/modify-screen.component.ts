import {
  Component,
  EventEmitter,
  HostListener,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import {
  defaultInstructionScreenModel,
  defaultStimuliScreenModel,
  defaultTransitionScreenModel,
  instructionScreenConstModel,
  instructionScreenModel,
  screenTypeModel,
  stimuliScreenConstModel,
  stimuliScreenModel,
  transitionScreenConstModel,
  transitionScreenModel
} from '../../shared/screenModel';
import {FormsModule} from '@angular/forms';
import {DecimalPipe} from '@angular/common';
import {UpdateScreensService} from '../../services/updateScreens/update-screens.service';
import {SaveService} from '../../services/save/save.service';
import {ConfigStimuliComponent} from '../config-stimuli/config-stimuli.component';
import {AutoSaveService} from '../../services/auto-save/auto-save.service';
import {FlashService} from '../../services/flash-message/flash.service';
import {MediaLibraryService, MediaType, StoredChosenMedia} from '../../core/media/media-library.service';
import {MediaValidationService} from '../../core/media/media-validation.service';
import {isSupportedMediaName, mediaAccept, mediaFormatsLabel} from '../../core/media/media-formats';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import {GlobalTransitionScreenComponent} from '../global-transition-screen/global-transition-screen.component';
import {ChoiceOption, ChoiceSettingComponent} from '../../shared/ui/choice-setting/choice-setting.component';
import {NumberSettingComponent} from '../../shared/ui/number-setting/number-setting.component';
import {HelpTipComponent} from '../../shared/ui/help-tip/help-tip.component';
import {FilePickerComponent} from '../../shared/ui/file-picker/file-picker.component';
import {INSTRUCTION_MEDIA_OPTIONS} from '../global-instruction-screen/global-instruction-screen.component';
import {I18nService, TranslationKey} from '../../core/i18n/i18n.service';
import {TranslatePipe} from '../../core/i18n/translate.pipe';
import {
  emptySlotCell,
  hiddenStimuliCell,
  isEmptySlot,
  isStimuliCase,
  cellHasMedia,
  countVisibleCells,
  isCellVisible,
  newStimuliCell,
  normalizeStimuliCells,
  StimuliCellsSummary,
  summarizeStimuliCells,
} from '../../shared/stimuli-cells';
import {STIMULI_SETTING_GROUPS, StimuliSettingGroup, stimuliSettingSummary} from '../../shared/stimuli-settings-summary';

/**
 * Opération sur un média, enregistrée pour pouvoir être annulée.
 *  - `acquire` : une référence a été ajoutée immédiatement (duplication) ;
 *  - `release` : une référence doit être libérée, mais seulement à la sortie de l'éditeur,
 *    pour qu'une annulation retrouve toujours le fichier.
 */
interface MediaJournalEntry {
  kind: 'acquire' | 'release';
  ref: string;
  type: MediaType;
}

interface GridSnapshot {
  rows: number;
  cols: number;
  cells: { [key: number]: any };
  /** Longueur du journal des médias au moment de l'instantané. */
  journalLength: number;
}

type ScreenKind = typeof transitionScreenConstModel | typeof instructionScreenConstModel | typeof stimuliScreenConstModel;


/** Nombre de cases d'une grille, ou `null` si les dimensions ne sont pas des entiers ≥ 1. */
function gridCellCount(rows: unknown, cols: unknown): number | null {
  const r = rows === null || rows === '' ? NaN : Number(rows);
  const c = cols === null || cols === '' ? NaN : Number(cols);
  return Number.isInteger(r) && r >= 1 && Number.isInteger(c) && c >= 1 ? r * c : null;
}

/**
 * Éditeur d'un écran (transition, instruction ou stimuli).
 *
 * Le contenu est modifié directement dans `screenToModify.values` (tableau positionnel,
 * voir `shared/screenModel.ts` et `CLAUDE.md`) : les index ne doivent pas être décalés.
 *
 * Pour les stimuli, l'éditeur gère une grille de cases (`values[12]`) avec des modes
 * d'édition exclusifs (dupliquer, échanger, sélection multiple, supprimer) et un historique
 * d'annulation de 20 étapes. La case active est configurée dans le panneau `app-config-stimuli`.
 * Règles des cases dans `shared/stimuli-cells.ts` : les cases créées (« + », lignes ou colonnes)
 * sont vides et affichées ; une case supprimée devient un emplacement vide, et une ligne ou une
 * colonne d'emplacements vides est retirée de la grille.
 */
@Component({
  selector: 'app-modify-screen',
  imports: [
    FormsModule,
    ConfigStimuliComponent,
    GlobalTransitionScreenComponent,
    ChoiceSettingComponent,
    NumberSettingComponent,
    HelpTipComponent,
    FilePickerComponent,
    DecimalPipe,
    TranslatePipe,
  ],
  templateUrl: './modify-screen.component.html',
  standalone: true,
  styleUrl: './modify-screen.component.css'
})
export class ModifyScreenComponent implements OnInit, OnDestroy {
  private readonly updateScreenService = inject(UpdateScreensService);
  private readonly saveService = inject(SaveService);
  private readonly autoSaveService = inject(AutoSaveService);
  private readonly media = inject(MediaLibraryService);
  private readonly validation = inject(MediaValidationService);
  private readonly flashService = inject(FlashService);
  private readonly confirmService = inject(ConfirmService);
  private readonly i18n = inject(I18nService);

  readonly screenKinds: {type: ScreenKind, label: TranslationKey, icon: string}[] = [
    {type: instructionScreenConstModel, label: 'screenType.instruction', icon: 'bi-chat-square-text'},
    {type: stimuliScreenConstModel, label: 'screenType.stimuli', icon: 'bi-grid-3x3-gap'},
    {type: transitionScreenConstModel, label: 'screenType.transition', icon: 'bi-hourglass-split'},
  ];
  readonly mediaTypeOptions = INSTRUCTION_MEDIA_OPTIONS;
  /** Valeurs `Tout` / `BonneReponse` exportées telles quelles ; seuls les libellés sont traduits. */
  readonly selectionChoiceOptions: ChoiceOption<string>[] = [
    {value: 'Tout', labelKey: 'editor.selectionChoice.all'},
    {value: 'BonneReponse', labelKey: 'editor.selectionChoice.good'},
  ];

  @Input() screenToModify!: screenTypeModel;
  /** Numéro de l'écran (à partir de 1) et nombre d'écrans de l'évaluation, pour l'en-tête. */
  @Input() screenNumber = 1;
  @Input() screenCount = 1;
  @Output() selectedScreenChange = new EventEmitter<{ screen: screenTypeModel, flag: boolean }>();

  actualTypeScreen: string = "";
  typeFile: string = "";
  nameFile: string = "";
  haveInstructionFile: boolean = false;
  haveStimuliSoundFile: boolean = false;
  instructionFile: any = "";
  stimuliFile: any = "";
  textToRead: string = '';
  fileDuration: number = 0;
  showWarningMessage: boolean = false;
  private instructionObjectUrl: string | null = null;
  private stimuliObjectUrl: string | null = null;

  dataStimuli!: {
    cell: number;
    screen: any;
    rows: number;
    cols: number;
  }
  /** Vrai lorsqu'une case est ouverte dans le panneau de configuration. */
  stimuliOffcanvasReady: boolean = false;
  configStimuliOpen: boolean = false;
  activeCellIndex: number | null = null;
  /** Case qui reçoit le focus clavier dans la grille (navigation aux flèches). */
  focusedCellIndex = 0;
  duplicateMode: boolean = false;
  deleteMode: boolean = false;
  duplicateSourceIndex: number | null = null;
  pendingDuplicateTarget: number | null = null;
  swapMode: boolean = false;
  swapSourceIndex: number | null = null;
  /**
   * Taille des cases (px). Par défaut assez grande pour lire tout le contenu d'une case
   * (miniature, noms de l'image et du son, état, pastilles) ; 64 sur petit écran.
   */
  cellSize: number = 160;
  private readonly minCellSize = 48;
  private readonly maxCellSize = 208;
  gridMaxHeight: number = 0;
  multiSelectMode: boolean = false;
  /** Groupe de réglages ouvert sous la barre des réglages, ou null. */
  openSetting: StimuliSettingGroup | null = null;
  readonly settingGroups = STIMULI_SETTING_GROUPS;
  protected readonly isCellVisible = isCellVisible;
  protected readonly cellHasMedia = cellHasMedia;
  protected readonly isEmptySlot = isEmptySlot;
  /** URL d'affichage de chaque image (une par fichier, révoquées à la sortie de l'éditeur). */
  private readonly cellImageUrlByFile = new WeakMap<Blob, string>();
  private readonly createdCellImageUrls = new Set<string>();
  /** Cases dont l'image a déjà été cherchée dans IndexedDB (pour ne pas la chercher en boucle). */
  private readonly resolvedImageCells = new WeakSet<object>();
  readonly mediaAcceptFor = mediaAccept;
  readonly mediaFormatsFor = mediaFormatsLabel;
  selectedCells: Set<number> = new Set<number>();
  pendingDeleteCells: number[] | null = null;
  private undoHistory: GridSnapshot[] = [];
  /** Dernière grille valide pendant une saisie incomplète des dimensions (voir `cellLayout`). */
  private pendingCellLayout: {rows: number; cols: number} | null = null;
  private readonly maxUndoHistory = 20;
  /** Opérations sur les médias depuis l'ouverture de l'éditeur (voir MediaJournalEntry). */
  private mediaJournal: MediaJournalEntry[] = [];
  /** Message lu par les lecteurs d'écran après une action sur la grille. */
  announcement = '';

  ngOnInit(): void {
    this.actualTypeScreen = this.screenToModify.type;
    if (this.screenToModify.type === stimuliScreenConstModel) {
      normalizeStimuliCells(this.screenToModify.values[12]);
      this.fillMissingCells();
    }
    if (window.innerWidth < 576) {
      this.cellSize = 64;
    }
    void this.initializeMediaState();
    this.updateGridViewport();
  }

  ngOnDestroy(): void {
    this.createdCellImageUrls.forEach(url => URL.revokeObjectURL(url));
    this.createdCellImageUrls.clear();
    this.setInstructionPreview('');
    this.setStimuliPreview('');
    void this.commitMediaJournal();
  }

  @HostListener('window:resize')
  updateGridViewport(): void {
    // Hauteur max de la zone grille basée sur l'écran : ~65 % de la hauteur visible.
    this.gridMaxHeight = Math.max(Math.round(window.innerHeight * 0.65), 240);
  }

  private async initializeMediaState(): Promise<void> {
    this.haveInstructionFile = await this.checkInstructionFileExist();
    this.haveStimuliSoundFile = await this.checkStimuliSoundFileExist();
  }

  // ---------------------------------------------------------------------------
  // Type d'écran
  // ---------------------------------------------------------------------------

  /** Vrai si l'écran contient du contenu qui serait perdu en changeant de type. */
  hasContent(): boolean {
    const v = this.screenToModify.values ?? [];
    if (this.screenToModify.type === instructionScreenConstModel) {
      return !!v[4];
    }
    if (this.screenToModify.type === stimuliScreenConstModel) {
      return !!v[10] || (Object.values(v[12] ?? {}) as any[]).some(cell => cell && (cell.imageName || cell.soundName));
    }
    return false;
  }

  /** Demande un changement de type, avec confirmation si du contenu serait perdu. */
  async requestTypeChange(type: ScreenKind): Promise<void> {
    if (type === this.screenToModify.type) return;
    if (this.hasContent()) {
      const confirmed = await this.confirmService.confirm({
        title: this.i18n.t('editor.changeType.title'),
        message: this.i18n.t('editor.changeType.message'),
        confirmLabel: this.i18n.t('editor.changeType.confirm'),
        tone: 'warning',
      });
      if (!confirmed) return;
    }
    this.queueScreenMediaRelease(this.screenToModify);
    this.changeTypeScreen(type);
  }

  /** Remplace l'écran par un écran vierge du type demandé (paramètres globaux appliqués). */
  changeTypeScreen(type: string) {
    this.actualTypeScreen = type;
    this.resetGridModes();
    this.openSetting = null;
    this.undoHistory = [];
    this.activeCellIndex = null;
    this.stimuliOffcanvasReady = false;
    switch (type){
      case transitionScreenConstModel : {
        let newTransitionScreen: transitionScreenModel = structuredClone(defaultTransitionScreenModel);
        newTransitionScreen = this.updateScreenService.updateTransitionScreen(newTransitionScreen, this.screenToModify.name, this.saveService.dataAuto.globalParamsTransitionScreen);
        this.screenToModify = newTransitionScreen;
        break;
      }
      case instructionScreenConstModel : {
        let newInstructionScreen: instructionScreenModel = structuredClone(defaultInstructionScreenModel);
        newInstructionScreen = this.updateScreenService.updateInstructionScreen(newInstructionScreen, this.screenToModify.name, this.saveService.dataAuto.globalParamsInstructionScreen);
        this.screenToModify = newInstructionScreen;
        void this.refreshInstructionMediaState();
        break;
      }
      case stimuliScreenConstModel : {
        let newStimuliScreen: stimuliScreenModel = structuredClone(defaultStimuliScreenModel);
        newStimuliScreen = this.updateScreenService.updateStimuliScreen(newStimuliScreen, this.screenToModify.name, this.saveService.dataAuto.globalParamsStimuliScreen);
        this.screenToModify = newStimuliScreen;
        void this.refreshStimuliSoundState();
        this.checkStimuliCells();
        break;
      }
      default :
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Écran d'instruction : média ou texte
  // ---------------------------------------------------------------------------

  /** Change le type de média de l'instruction ; l'ancien média est libéré. */
  changeTypeFile(type: string){
    if (this.screenToModify.type === instructionScreenConstModel){
      const previousRef = this.screenToModify.values[8] || this.screenToModify.values[4];
      const previousType = this.getInstructionMediaType();
      const previousWasFile = this.typeFile !== 'Texte' && !!previousRef;

      this.screenToModify.values[3] = type;
      this.screenToModify.values[4] = "";
      this.screenToModify.values[5] = undefined;
      this.screenToModify.values[8] = '';
      this.typeFile = type;
      this.textToRead = '';
      this.haveInstructionFile = false;
      this.setInstructionPreview('');

      if (previousWasFile) {
        this.mediaJournal.push({kind: 'release', ref: previousRef, type: previousType});
      }
    }
  }

  /** Enregistre le média choisi pour l'instruction (remplace et libère le précédent). */
  async getInstructionFile(event: Event | File){
    const file = event instanceof File ? event : (event.target as HTMLInputElement)?.files?.[0];
    if (file && this.screenToModify.type === instructionScreenConstModel) {
      const previousRef = this.screenToModify.values[8] || this.screenToModify.values[4];
      const mediaType = this.getInstructionMediaType();
      if (!await this.isAccepted(file, mediaType)) return;
      let stored: StoredChosenMedia;
      try {
        stored = await this.media.storeChosen(file, mediaType, previousRef);
      } catch (error) {
        console.error('Enregistrement du média impossible :', error);
        this.flashService.show('error', this.i18n.t('editor.error.fileSave', {name: file.name}));
        return;
      }

      if (previousRef && previousRef !== stored.id) {
        this.mediaJournal.push({kind: 'release', ref: previousRef, type: mediaType});
      }

      // Copie gardée par le navigateur, et non le fichier choisi (lien vers le disque).
      this.screenToModify.values[4] = stored.fileName;
      this.screenToModify.values[5] = stored.file;
      this.screenToModify.values[8] = stored.id;
      this.haveInstructionFile = true;
      this.nameFile = stored.fileName;
      this.setInstructionPreview(URL.createObjectURL(stored.file));
      this.getFileDuration(stored.file);

      if (!(event instanceof File) && event.target instanceof HTMLInputElement) {
        event.target.value = '';
      }
    } else {
      this.haveInstructionFile = false;
    }
  }

  /** Enregistre le son global de l'écran de stimuli (remplace et libère le précédent). */
  async getStimuliSoundFile(event: Event | File){
    const file = event instanceof File ? event : (event.target as HTMLInputElement)?.files?.[0];
    if (file && this.screenToModify.type === stimuliScreenConstModel) {
      const previousRef = this.screenToModify.values[13] || this.screenToModify.values[10];
      if (!await this.isAccepted(file, 'sound')) return;
      let stored: StoredChosenMedia;
      try {
        stored = await this.media.storeChosen(file, 'sound', previousRef);
      } catch (error) {
        console.error('Enregistrement du son impossible :', error);
        this.flashService.show('error', this.i18n.t('editor.error.soundSave', {name: file.name}));
        return;
      }

      if (previousRef && previousRef !== stored.id) {
        this.mediaJournal.push({kind: 'release', ref: previousRef, type: 'sound'});
      }

      // Copie gardée par le navigateur, et non le fichier choisi (lien vers le disque).
      this.screenToModify.values[10] = stored.fileName;
      this.screenToModify.values[11] = stored.file;
      this.screenToModify.values[13] = stored.id;
      this.haveStimuliSoundFile = true;
      this.nameFile = stored.fileName;
      this.setStimuliPreview(URL.createObjectURL(stored.file));
      this.typeFile = "Son";

      if (!(event instanceof File) && event.target instanceof HTMLInputElement) {
        event.target.value = '';
      }
    } else {
      this.haveStimuliSoundFile = false;
    }
  }

  /** Contrôle le fichier choisi ; s'il est refusé, le message s'affiche et l'écran ne change pas. */
  private async isAccepted(file: File, type: MediaType): Promise<boolean> {
    const rejection = await this.validation.rejectionMessage(file, type);
    if (rejection) this.flashService.show('error', rejection);
    return !rejection;
  }

  /** Média déjà présent (sauvegarde, import) dans un format non lu par GazePlay-Learning. */
  isUnsupportedMedia(fileName: string | undefined, type: MediaType): boolean {
    return !!fileName && !isSupportedMediaName(fileName, type);
  }

  async checkInstructionFileExist(): Promise<boolean> {
    if (this.screenToModify.type === instructionScreenConstModel){
      this.typeFile = this.screenToModify.values[3];
      if (this.typeFile === 'Texte'){
        this.textToRead = this.screenToModify.values[4];
        this.setInstructionPreview('');
        return false;
      }else {
        if (this.screenToModify.values[4] !== ''){
          this.nameFile = this.screenToModify.values[4];
          const mediaFile = await this.media.resolve(this.screenToModify.values[8] || this.screenToModify.values[4], this.getInstructionMediaType());
          if (mediaFile) {
            this.screenToModify.values[5] = mediaFile.file;
            this.screenToModify.values[8] = mediaFile.id;
            this.setInstructionPreview(URL.createObjectURL(mediaFile.file));
            this.getFileDuration(mediaFile.file);
            return true;
          }
        }else {
          this.setInstructionPreview('');
        }
      }
    }
    return false;
  }

  async checkStimuliSoundFileExist(): Promise<boolean> {
    if (this.screenToModify.type === stimuliScreenConstModel){
      this.typeFile = "Son";
      if (this.screenToModify.values[10] !== ''){
        this.nameFile = this.screenToModify.values[10];
        const mediaFile = await this.media.resolve(this.screenToModify.values[13] || this.screenToModify.values[10], 'sound');
        if (mediaFile) {
          this.screenToModify.values[11] = mediaFile.file;
          this.screenToModify.values[13] = mediaFile.id;
          this.setStimuliPreview(URL.createObjectURL(mediaFile.file));
          return true;
        }
      }else {
        this.setStimuliPreview('');
        return false;
      }
    }
    return false;
  }

  private async refreshInstructionMediaState(): Promise<void> {
    this.haveInstructionFile = await this.checkInstructionFileExist();
  }

  private async refreshStimuliSoundState(): Promise<void> {
    this.haveStimuliSoundFile = await this.checkStimuliSoundFileExist();
  }

  /** Retire le média (image ou vidéo) de l'instruction. */
  async deleteImageInstruction(): Promise<void> {
    await this.removeInstructionMedia(this.getInstructionMediaType());
  }

  /** Retire le son de l'instruction. */
  async deleteSoundInstruction(): Promise<void> {
    await this.removeInstructionMedia('sound');
  }

  private async removeInstructionMedia(type: MediaType): Promise<void> {
    const ref = this.screenToModify.values[8] || this.screenToModify.values[4];

    this.screenToModify.values[4] = '';
    this.screenToModify.values[5] = undefined;
    this.screenToModify.values[8] = '';

    this.haveInstructionFile = false;
    this.setInstructionPreview('');

    if (ref) {
      this.mediaJournal.push({kind: 'release', ref, type});
    }
    this.autoSaveService.autoSave('instruction');
  }

  /** Retire le son global de l'écran de stimuli. */
  async deleteSoundStimuli(): Promise<void> {
    const ref = this.screenToModify.values[13] || this.screenToModify.values[10];

    this.screenToModify.values[10] = '';
    this.screenToModify.values[11] = undefined;
    this.screenToModify.values[13] = '';

    this.haveStimuliSoundFile = false;
    this.setStimuliPreview('');

    if (ref) {
      this.mediaJournal.push({kind: 'release', ref, type: 'sound'});
    }
    this.autoSaveService.autoSave('stimuli');
  }

  private getInstructionMediaType(): MediaType {
    switch (this.typeFile) {
      case 'Video':
        return 'video';
      case 'Son':
        return 'sound';
      default:
        return 'image';
    }
  }

  private setInstructionPreview(url: string): void {
    if (this.instructionObjectUrl) {
      URL.revokeObjectURL(this.instructionObjectUrl);
      this.instructionObjectUrl = null;
    }
    this.instructionFile = url;
    if (url) {
      this.instructionObjectUrl = url;
    }
  }

  private setStimuliPreview(url: string): void {
    if (this.stimuliObjectUrl) {
      URL.revokeObjectURL(this.stimuliObjectUrl);
      this.stimuliObjectUrl = null;
    }
    this.stimuliFile = url;
    if (url) {
      this.stimuliObjectUrl = url;
    }
  }

  /** Mesure la durée d'une vidéo ou d'un son (comparée au délai de l'écran en sortie). */
  getFileDuration(fileUser: File){
    if (this.typeFile === 'Video' || this.typeFile === 'Son'){
      const file = fileUser;
      const media = document.createElement(file.type.startsWith('audio') ? 'audio' : 'video');
      media.src = URL.createObjectURL(file);
      media.preload = 'metadata';
      media.onloadedmetadata = () => {
        this.fileDuration = media.duration;
        URL.revokeObjectURL(media.src);
      };
    }
  }

  getText(event: string){
    if (this.screenToModify.type === instructionScreenConstModel){
      this.textToRead = event;
      this.screenToModify.values[4] = event;
    }
  }

  /** Lit le texte de la consigne avec la synthèse vocale du navigateur. */
  playText() {
    if (!this.textToRead?.trim()) return;
    if (typeof window.speechSynthesis === 'undefined') {
      this.flashService.show('warning', this.i18n.t('editor.text.noSpeech'));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(this.textToRead);
    // Le texte est saisi par l'utilisateur : on suppose qu'il est dans la langue de l'interface.
    utterance.lang = this.i18n.language() === 'en' ? 'en-GB' : 'fr-FR';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  // ---------------------------------------------------------------------------
  // Grille de stimuli
  // ---------------------------------------------------------------------------

  /** Ouvre un groupe de réglages sous la barre, ou le referme s'il est déjà ouvert. */
  toggleSetting(group: StimuliSettingGroup): void {
    this.openSetting = this.openSetting === group ? null : group;
  }

  /** Referme le groupe de réglages ouvert (Échap) et rend le focus à son bouton. */
  closeSetting(): void {
    const group = this.openSetting;
    this.openSetting = null;
    if (group) setTimeout(() => document.getElementById(`setting-chip-${group}`)?.focus());
  }

  /** Valeur actuelle d'un groupe de réglages, affichée sur son bouton. */
  settingSummary(group: StimuliSettingGroup): string {
    return stimuliSettingSummary(this.screenToModify.values, group, this.i18n);
  }

  /** Résumé affiché sous la grille : cases affichées (dont bonnes réponses), vides affichées, non affichées. */
  get cellsSummary(): StimuliCellsSummary {
    return summarizeStimuliCells(this.screenToModify.values[12], this.rows, this.cols);
  }

  /** Nombre maximal de cases à sélectionner : les cases affichées (au moins 1). */
  get selectableMax(): number {
    return Math.max(1, countVisibleCells(this.screenToModify.values[12], this.rows, this.cols));
  }

  get totalCells(): number[] {
    return Array.from({ length: this.screenToModify.values[0] * this.screenToModify.values[1] }, (_, i) => i + 1);
  }

  get rows(): number {
    return Number(this.screenToModify.values[0]) || 1;
  }

  get cols(): number {
    return Number(this.screenToModify.values[1]) || 1;
  }

  /**
   * Change le nombre de lignes (`dimension` 0) ou de colonnes (1) saisi dans les réglages.
   *
   * La valeur est enregistrée telle quelle (le champ signale lui-même une valeur invalide),
   * mais une saisie vide ou invalide — par exemple le champ vidé avant de taper un autre
   * nombre — ne retire aucune case. Une réduction qui retire des cases est annulable
   * (« Annuler ») et leurs médias ne sont libérés qu'à la sortie de l'éditeur.
   */
  setGridSize(dimension: 0 | 1, value: number | null): void {
    const layout = this.cellLayout();
    const rows = dimension === 0 ? value : layout.rows;
    const cols = dimension === 1 ? value : layout.cols;
    const listScreen = this.screenToModify.values[12] ?? {};

    if (gridCellCount(rows, cols) === null) {
      // Saisie en cours (champ vidé…) : les cases restent rangées selon la dernière grille valide.
      this.pendingCellLayout = layout;
      this.screenToModify.values[dimension] = value;
      return;
    }

    const newRows = Number(rows);
    const newCols = Number(cols);
    const removed = Object.keys(listScreen).map(Number).filter(index => {
      const [r, c] = [Math.floor(index / layout.cols), index % layout.cols];
      return (r >= newRows || c >= newCols) && isStimuliCase(listScreen[index]);
    });

    if (removed.length > 0) {
      this.saveSnapshot(layout); // dimensions et cases d'avant la réduction
      for (const index of removed) {
        this.queueCellMediaRelease(listScreen[index]);
      }
    }
    this.screenToModify.values[dimension] = value;
    if (newCols !== layout.cols) {
      this.moveCellsToColumns(layout, newCols);
    }
    // L'autre champ peut être en cours de saisie : on retient alors la grille où sont les cases.
    this.pendingCellLayout = gridCellCount(this.screenToModify.values[0], this.screenToModify.values[1]) === null
      ? {rows: newRows, cols: newCols} : null;
    this.checkStimuliCells();
    if (removed.length > 0) {
      this.announce(this.i18n.t('editor.announce.gridReduced', {count: removed.length}));
    }
  }

  /**
   * Grille selon laquelle les cases (`values[12]`, rangées ligne par ligne) sont placées : celle des
   * réglages, ou la dernière valide pendant une saisie incomplète.
   */
  private cellLayout(): {rows: number; cols: number} {
    if (gridCellCount(this.screenToModify.values[0], this.screenToModify.values[1]) !== null) {
      return {rows: Number(this.screenToModify.values[0]), cols: Number(this.screenToModify.values[1])};
    }
    return this.pendingCellLayout ?? {rows: this.rows, cols: this.cols};
  }

  /**
   * Replace les cases quand le nombre de colonnes change, pour que chacune garde sa ligne et sa
   * colonne : retirer une colonne retire la colonne de droite (et pas les dernières cases de la
   * liste), en ajouter une ajoute des cases vides à droite. La case ouverte dans le panneau et la
   * case focalisable suivent leur case ; une case ouverte qui disparaît referme le panneau.
   */
  private moveCellsToColumns(layout: {rows: number; cols: number}, newCols: number): void {
    const listScreen = this.screenToModify.values[12];
    const newIndex = (index: number): number | null => {
      const [r, c] = [Math.floor(index / layout.cols), index % layout.cols];
      return c < newCols ? r * newCols + c : null;
    };
    const moved: { [key: number]: any } = {};
    for (const key of Object.keys(listScreen).map(Number)) {
      const target = newIndex(key);
      if (target !== null) moved[target] = listScreen[key];
      delete listScreen[key];
    }
    for (let i = 0; i < layout.rows * newCols; i++) {
      listScreen[i] = moved[i] ?? newStimuliCell();
    }
    this.followMovedCells(newIndex);
  }

  /**
   * Ajuste le dictionnaire des cases (`values[12]`) au nombre de cases de la grille.
   * Sans dimensions valides (entiers ≥ 1), les cases sont conservées telles quelles.
   */
  checkStimuliCells(){
    const numberCells = gridCellCount(this.screenToModify.values[0], this.screenToModify.values[1]);
    if (numberCells === null) return;
    const listScreen = this.screenToModify.values[12];
    const numberKey = Object.keys(listScreen).length;
    if (numberKey < numberCells){
      for (let i = numberKey; i < numberCells; i++){
        listScreen[i] = newStimuliCell();
      }
    }else {
      for (const keyNumber in listScreen){
        if (Number(keyNumber) >= numberCells){
          delete listScreen[keyNumber];
        }
      }
    }
    if (this.focusedCellIndex >= numberCells) {
      this.focusedCellIndex = 0;
    }
    if (this.activeCellIndex !== null && this.activeCellIndex >= numberCells) {
      this.configStimuliOpen = false;
      this.activeCellIndex = null;
      this.stimuliOffcanvasReady = false;
    }
  }

  /**
   * Anciennes données : une case absente du dictionnaire était montrée comme une case vide non
   * affichée. Elle est créée telle quelle, pour que toutes les cases de la grille existent.
   */
  private fillMissingCells(): void {
    const numberCells = gridCellCount(this.screenToModify.values[0], this.screenToModify.values[1]);
    const listScreen = this.screenToModify.values[12];
    if (numberCells === null || !listScreen || typeof listScreen !== 'object') return;
    for (let i = 0; i < numberCells; i++) {
      listScreen[i] ??= hiddenStimuliCell();
    }
  }

  /**
   * Retire les lignes et les colonnes qui n'ont plus que des emplacements vides (après une
   * suppression ou un échange). La grille garde au moins une ligne et une colonne. Appelée après
   * un instantané d'annulation : « Annuler » rétablit aussi les lignes et colonnes retirées.
   */
  private removeEmptySlotLines(): void {
    const layout = this.cellLayout();
    const listScreen = this.screenToModify.values[12];
    const at = (r: number, c: number) => listScreen[r * layout.cols + c];
    const range = (n: number) => Array.from({length: n}, (_, i) => i);
    let keptRows = range(layout.rows).filter(r => range(layout.cols).some(c => !isEmptySlot(at(r, c))));
    let keptCols = range(layout.cols).filter(c => range(layout.rows).some(r => !isEmptySlot(at(r, c))));
    if (keptRows.length === 0) keptRows = [0];
    if (keptCols.length === 0) keptCols = [0];
    const removedRows = layout.rows - keptRows.length;
    const removedCols = layout.cols - keptCols.length;
    if (removedRows === 0 && removedCols === 0) return;

    const newCols = keptCols.length;
    const newIndex = (index: number): number | null => {
      const ri = keptRows.indexOf(Math.floor(index / layout.cols));
      const ci = keptCols.indexOf(index % layout.cols);
      return ri < 0 || ci < 0 ? null : ri * newCols + ci;
    };
    const moved: { [key: number]: any } = {};
    for (const key of Object.keys(listScreen).map(Number)) {
      const target = newIndex(key);
      if (target !== null) moved[target] = listScreen[key];
      delete listScreen[key];
    }
    Object.assign(listScreen, moved);
    this.screenToModify.values[0] = keptRows.length;
    this.screenToModify.values[1] = newCols;
    this.pendingCellLayout = null;
    this.followMovedCells(newIndex);
    this.announce(this.i18n.t('editor.announce.linesRemoved', {rows: removedRows, cols: removedCols}));
  }

  /** Après un déplacement des cases : la case focalisable et la case ouverte suivent leur case. */
  private followMovedCells(newIndex: (index: number) => number | null): void {
    this.focusedCellIndex = newIndex(this.focusedCellIndex) ?? 0;
    if (this.activeCellIndex === null) return;
    const active = newIndex(this.activeCellIndex);
    if (active === null) {
      this.configStimuliOpen = false;
      this.activeCellIndex = null;
      this.stimuliOffcanvasReady = false;
    } else {
      this.activeCellIndex = active;
      this.dataStimuli = {...this.dataStimuli, cell: active, rows: this.rows, cols: this.cols};
    }
  }

  /**
   * Action principale sur une case : selon le mode actif, la sélectionne, l'échange, la
   * duplique, la supprime, ou l'ouvre dans le panneau de configuration.
   */
  openStimuliData(cellNumber: number) {
    this.focusedCellIndex = cellNumber;
    const listScreenAll = this.screenToModify.values[12];
    if (this.multiSelectMode) {
      if (!isStimuliCase(listScreenAll[cellNumber])) return;
      if (this.selectedCells.has(cellNumber)) {
        this.selectedCells.delete(cellNumber);
      } else {
        this.selectedCells.add(cellNumber);
      }
      this.announce(this.i18n.t('editor.announce.selectedCount', {count: this.selectedCells.size}));
      return;
    }
    if (this.swapMode) {
      if (this.swapSourceIndex === null) {
        if (!isStimuliCase(listScreenAll[cellNumber])) return;
        this.swapSourceIndex = cellNumber;
        this.announce(this.i18n.t('editor.announce.swapSource', {n: cellNumber + 1}));
        return;
      }
      if (this.swapSourceIndex === cellNumber) {
        this.swapSourceIndex = null;
        return;
      }
      this.saveSnapshot();
      this.swapCells(this.swapSourceIndex, cellNumber);
      this.announce(this.i18n.t('editor.announce.swapped', {a: this.swapSourceIndex + 1, b: cellNumber + 1}));
      this.swapSourceIndex = null;
      this.swapMode = false;
      this.removeEmptySlotLines();
      return;
    }
    if (this.duplicateMode) {
      if (this.pendingDuplicateTarget !== null) return;
      if (this.duplicateSourceIndex === null) {
        if (!isStimuliCase(listScreenAll[cellNumber])) return;
        this.duplicateSourceIndex = cellNumber;
        // S'il n'y a qu'une seule case, on ajoute une colonne pour avoir une destination
        if (Number(this.screenToModify.values[0]) * Number(this.screenToModify.values[1]) === 1) {
          this.screenToModify.values[1] = Number(this.screenToModify.values[1]) + 1;
          this.checkStimuliCells();
        }
        this.announce(this.i18n.t('editor.announce.copySource', {n: cellNumber + 1}));
        return;
      }
      const target = listScreenAll[cellNumber];
      if (!target) return;
      if (this.duplicateSourceIndex === cellNumber) return;
      if (cellHasMedia(target)) {
        this.pendingDuplicateTarget = cellNumber;
        return;
      }
      this.saveSnapshot();
      this.duplicateCell(this.duplicateSourceIndex, cellNumber);
      this.announce(this.i18n.t('editor.announce.duplicated', {from: this.duplicateSourceIndex + 1, to: cellNumber + 1}));
      this.duplicateSourceIndex = null;
      this.duplicateMode = false;
      return;
    }
    if (this.deleteMode) {
      if (!isStimuliCase(listScreenAll[cellNumber])) return;
      this.requestDelete([cellNumber]);
      return;
    }
    if (!listScreenAll[cellNumber]) {
      listScreenAll[cellNumber] = hiddenStimuliCell();
    }
    const listScreen = this.screenToModify.values[12];
    this.activeCellIndex = cellNumber;
    this.dataStimuli = {
      cell: cellNumber,
      screen: listScreen,
      rows: this.screenToModify.values[0],
      cols: this.screenToModify.values[1]
    };
    this.stimuliOffcanvasReady = true;
    this.openOffcanvasStimuli();
  }

  /** Navigation au clavier dans la grille (flèches, Début, Fin). */
  onGridKeydown(event: KeyboardEvent, index: number): void {
    const cols = this.cols;
    const total = this.rows * cols;
    let target = index;
    switch (event.key) {
      case 'ArrowRight': target = Math.min(total - 1, index + 1); break;
      case 'ArrowLeft': target = Math.max(0, index - 1); break;
      case 'ArrowDown': target = index + cols < total ? index + cols : index; break;
      case 'ArrowUp': target = index - cols >= 0 ? index - cols : index; break;
      case 'Home': target = Math.floor(index / cols) * cols; break;
      case 'End': target = Math.floor(index / cols) * cols + cols - 1; break;
      case 'Escape':
        if (this.anyModeActive()) {
          event.preventDefault();
          this.resetGridModes();
          this.announce(this.i18n.t('editor.announce.modeOff'));
        }
        return;
      default:
        return;
    }
    event.preventDefault();
    this.focusCell(target);
  }

  /** Place le focus clavier sur une case de la grille. */
  focusCell(index: number): void {
    this.focusedCellIndex = index;
    setTimeout(() => document.getElementById(`stimuli-cell-${index}`)?.focus());
  }

  /** Nom accessible d'une case : position, contenu, réponse attendue et état. */
  cellLabel(index: number): string {
    const cell = this.screenToModify.values[12]?.[index];
    const row = Math.floor(index / this.cols) + 1;
    const col = (index % this.cols) + 1;
    const t = (key: TranslationKey, params?: Record<string, string | number>) => this.i18n.t(key, params);
    const position = t('editor.cell.position', {n: index + 1, row, col});
    if (!cell) {
      return t('editor.cell.hidden', {position});
    }
    if (isEmptySlot(cell)) {
      return this.activeCellIndex === index
        ? t('editor.cell.fullStates', {position, parts: t('editor.cell.emptySlotState'), states: t('editor.cell.editing')})
        : t('editor.cell.emptySlot', {position});
    }
    const parts: string[] = [];
    parts.push(cell.imageName ? t('editor.cell.image', {name: cell.imageName}) : t('editor.cell.noImage'));
    if (cell.soundName) parts.push(t('editor.cell.sound', {name: cell.soundName}));
    parts.push(isCellVisible(cell)
      ? t(cell.goodAnswer === true ? 'editor.cell.good' : 'editor.cell.wrong')
      : t('editor.cell.notDisplayedState'));
    if (this.hasUnsupportedMedia(cell)) parts.push(t('editor.cell.unsupported'));
    const states: string[] = [];
    if (this.duplicateSourceIndex === index) states.push(t('editor.cell.toDuplicate'));
    if (this.swapSourceIndex === index) states.push(t('editor.cell.toSwap'));
    if (this.activeCellIndex === index) states.push(t('editor.cell.editing'));
    return states.length
      ? t('editor.cell.fullStates', {position, parts: parts.join(', '), states: states.join(', ')})
      : t('editor.cell.full', {position, parts: parts.join(', ')});
  }

  toggleDuplicateMode() {
    this.duplicateMode = !this.duplicateMode;
    this.duplicateSourceIndex = null;
    this.pendingDuplicateTarget = null;
    if (this.duplicateMode) {
      this.deleteMode = false;
      this.swapMode = false;
      this.swapSourceIndex = null;
      this.multiSelectMode = false;
      this.selectedCells.clear();
      this.releaseActiveCell();
      this.announce(this.i18n.t('editor.announce.duplicateMode'));
    }
  }

  /**
   * En activant un outil de la grille (dupliquer, échanger, sélection multiple, supprimer), la case
   * ouverte dans le panneau est refermée : son contour de case active se confondrait avec celui
   * d'une case choisie par l'outil. Le focus reste sur le bouton de l'outil.
   */
  private releaseActiveCell(): void {
    this.configStimuliOpen = false;
    this.activeCellIndex = null;
    this.stimuliOffcanvasReady = false;
  }

  /** Active ou arrête la sélection multiple (la case ouverte est refermée, voir `releaseActiveCell`). */
  toggleMultiSelectMode() {
    this.multiSelectMode = !this.multiSelectMode;
    this.selectedCells.clear();
    this.pendingDeleteCells = null;
    if (this.multiSelectMode) {
      this.releaseActiveCell();
      this.duplicateMode = false;
      this.duplicateSourceIndex = null;
      this.pendingDuplicateTarget = null;
      this.swapMode = false;
      this.swapSourceIndex = null;
      this.deleteMode = false;
      this.announce(this.i18n.t('editor.announce.multiMode'));
    }
  }

  /**
   * URL de l'image d'une case, pour les deux modes de la grille. Elle suit tout changement de la
   * case (nouveau fichier, duplication, échange, annulation), car elle dépend du fichier lui-même.
   * Un fichier pas encore chargé (reprise d'une sauvegarde) est cherché une seule fois.
   */
  cellImageUrl(cell: any): string | null {
    if (!cell || !cell.imageName) return null;
    if (cell.imageFile instanceof Blob) {
      let url = this.cellImageUrlByFile.get(cell.imageFile);
      if (!url) {
        url = URL.createObjectURL(cell.imageFile);
        this.cellImageUrlByFile.set(cell.imageFile, url);
        this.createdCellImageUrls.add(url);
      }
      return url;
    }
    if (!this.resolvedImageCells.has(cell)) {
      this.resolvedImageCells.add(cell);
      void this.resolveCellImage(cell);
    }
    return null;
  }

  private async resolveCellImage(cell: any): Promise<void> {
    const name = cell.imageName;
    const match = await this.media.resolve(cell.imageId || name, 'image');
    // La case a pu changer d'image pendant la recherche.
    if (match && cell.imageName === name && !(cell.imageFile instanceof Blob)) {
      cell.imageFile = match.file;
      cell.imageId = match.id;
    }
  }

  hasUnsupportedMedia(cell: any): boolean {
    return !!cell
      && (this.isUnsupportedMedia(cell.imageName, 'image') || this.isUnsupportedMedia(cell.soundName, 'sound'));
  }

  /** Bouton « Supprimer » : en multi-sélection on supprime la sélection, sinon on (dé)active le mode suppression simple. */
  onDeleteClick() {
    if (this.multiSelectMode) {
      if (this.selectedCells.size > 0) {
        this.requestDelete([...this.selectedCells]);
      }
      return;
    }
    this.toggleDeleteMode();
  }

  confirmOverwrite() {
    if (this.duplicateSourceIndex !== null && this.pendingDuplicateTarget !== null) {
      this.saveSnapshot();
      this.duplicateCell(this.duplicateSourceIndex, this.pendingDuplicateTarget);
      this.announce(this.i18n.t('editor.announce.replaced', {n: this.pendingDuplicateTarget + 1}));
    }
    this.pendingDuplicateTarget = null;
    this.duplicateSourceIndex = null;
    this.duplicateMode = false;
  }

  cancelOverwrite() {
    this.pendingDuplicateTarget = null;
  }

  /** Case vide affichée : une case créée (« + »). */
  private emptyCell() {
    return newStimuliCell();
  }

  /**
   * Indique si l'on peut ajouter une case dans une direction : seulement au bord de la grille,
   * qui s'agrandit d'une ligne ou d'une colonne (les nouvelles cases sont non affichées).
   */
  canAddAdjacent(cellIndex: number, direction: 'top' | 'bottom' | 'left' | 'right'): boolean {
    const rows = Number(this.screenToModify.values[0]);
    const cols = Number(this.screenToModify.values[1]);
    const r = Math.floor(cellIndex / cols);
    const c = cellIndex % cols;
    let targetR = r;
    let targetC = c;
    if (direction === 'top') targetR = r - 1;
    if (direction === 'bottom') targetR = r + 1;
    if (direction === 'left') targetC = c - 1;
    if (direction === 'right') targetC = c + 1;
    return targetR < 0 || targetR >= rows || targetC < 0 || targetC >= cols;
  }

  /** Ajoute une ligne ou une colonne de cases non affichées à côté d'une case du bord. */
  addAdjacent(event: Event, cellIndex: number, direction: 'top' | 'bottom' | 'left' | 'right') {
    event.stopPropagation();
    const rows = Number(this.screenToModify.values[0]);
    const cols = Number(this.screenToModify.values[1]);
    const listScreen = this.screenToModify.values[12];
    const r = Math.floor(cellIndex / cols);
    const c = cellIndex % cols;

    let targetR = r;
    let targetC = c;
    if (direction === 'top') targetR = r - 1;
    if (direction === 'bottom') targetR = r + 1;
    if (direction === 'left') targetC = c - 1;
    if (direction === 'right') targetC = c + 1;

    if (targetR >= 0 && targetR < rows && targetC >= 0 && targetC < cols) return;
    this.announce(this.i18n.t(`editor.announce.added.${direction}` as const, {n: cellIndex + 1}));

    this.saveSnapshot();

    if (direction === 'bottom') {
      this.screenToModify.values[0] = rows + 1;
      this.checkStimuliCells();
      const newRowStart = rows * cols;
      for (let cc = 0; cc < cols; cc++) {
        listScreen[newRowStart + cc] = this.emptyCell();
      }
      return;
    }

    if (direction === 'top') {
      const snapshot: { [key: number]: any } = {};
      for (let i = 0; i < rows * cols; i++) snapshot[i] = listScreen[i];
      this.screenToModify.values[0] = rows + 1;
      for (let cc = 0; cc < cols; cc++) {
        listScreen[cc] = this.emptyCell();
      }
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          listScreen[(rr + 1) * cols + cc] = snapshot[rr * cols + cc];
        }
      }
      return;
    }

    const newCols = cols + 1;
    const snapshot: { [key: number]: any } = {};
    for (let i = 0; i < rows * cols; i++) snapshot[i] = listScreen[i];
    this.screenToModify.values[1] = newCols;
    this.checkStimuliCells();

    for (let rr = 0; rr < rows; rr++) {
      const newCell = this.emptyCell();
      if (direction === 'right') {
        for (let cc = 0; cc < cols; cc++) {
          listScreen[rr * newCols + cc] = snapshot[rr * cols + cc];
        }
        listScreen[rr * newCols + cols] = newCell;
      } else {
        listScreen[rr * newCols] = newCell;
        for (let cc = 0; cc < cols; cc++) {
          listScreen[rr * newCols + cc + 1] = snapshot[rr * cols + cc];
        }
      }
    }
  }

  /** Nom accessible (clé) d'un bouton « + » : « Ajouter une case au-dessus de la case {n} ». */
  addCellLabel(direction: string): TranslationKey {
    return `editor.addCell.${direction as 'top' | 'bottom' | 'left' | 'right'}.of` as const;
  }

  /** Infobulle (clé) d'un bouton « + » : « Ajouter une case au-dessus ». */
  addCellTitle(direction: string): TranslationKey {
    return `editor.addCell.${direction as 'top' | 'bottom' | 'left' | 'right'}` as const;
  }

  toggleDeleteMode() {
    this.deleteMode = !this.deleteMode;
    if (this.deleteMode) {
      this.duplicateMode = false;
      this.duplicateSourceIndex = null;
      this.pendingDuplicateTarget = null;
      this.swapMode = false;
      this.swapSourceIndex = null;
      this.multiSelectMode = false;
      this.selectedCells.clear();
      this.releaseActiveCell();
      this.announce(this.i18n.t('editor.announce.deleteMode'));
    }
  }

  /**
   * Demande, avec confirmation, la suppression des cases données : elles deviendront des
   * emplacements vides (les emplacements vides déjà présents sont ignorés).
   */
  private requestDelete(indices: number[]) {
    const listScreen = this.screenToModify.values[12];
    const toDelete = indices.filter(i => isStimuliCase(listScreen[i]));
    if (toDelete.length === 0) {
      this.deleteMode = false;
      return;
    }
    this.pendingDeleteCells = toDelete;
  }

  /** Question de confirmation de la suppression, avec les numéros des cases concernées. */
  get deleteQuestion(): string {
    const numbers = [...(this.pendingDeleteCells ?? [])].sort((a, b) => a - b).map(i => String(i + 1));
    if (numbers.length === 1) return this.i18n.t('editor.deleteCells.askOne', {n: numbers[0]});
    const list = new Intl.ListFormat(this.i18n.language(), {type: 'conjunction'}).format(numbers);
    return this.i18n.t('editor.deleteCells.ask', {list});
  }

  /** Case en attente de confirmation de suppression : même contour que la sélection multiple. */
  isPendingDelete(index: number): boolean {
    return this.pendingDeleteCells?.includes(index) ?? false;
  }

  confirmDelete() {
    if (this.pendingDeleteCells) {
      this.performDelete(this.pendingDeleteCells);
    }
  }

  cancelDelete() {
    this.pendingDeleteCells = null;
  }

  private performDelete(indices: number[]) {
    this.saveSnapshot();
    for (const i of indices) {
      this.clearCellWithIDB(i);
    }
    this.announce(this.i18n.t('editor.announce.deleted', {count: indices.length}));
    this.selectedCells.clear();
    this.pendingDeleteCells = null;
    this.deleteMode = false;
    this.multiSelectMode = false;
    this.removeEmptySlotLines();
  }

  /**
   * Supprime une case, qui devient un emplacement vide. Ses médias seront libérés à la sortie de
   * l'éditeur (et pas avant, pour que « Annuler » puisse les restaurer).
   */
  private clearCellWithIDB(cellNumber: number) {
    const listScreen = this.screenToModify.values[12];
    const cell = listScreen[cellNumber];
    if (isEmptySlot(cell)) return;

    listScreen[cellNumber] = emptySlotCell();
    this.queueCellMediaRelease(cell);

    if (this.activeCellIndex === cellNumber) {
      this.activeCellIndex = null;
      this.stimuliOffcanvasReady = false;
    }
  }

  /**
   * Copie le contenu d'une case vers une autre. Les médias copiés gagnent une référence
   * (rendue si l'opération est annulée) ; ceux de la case remplacée seront libérés.
   */
  duplicateCell(sourceIndex: number, targetIndex: number) {
    const listScreen = this.screenToModify.values[12];
    const source = listScreen[sourceIndex];
    if (!source || sourceIndex === targetIndex) return;

    const previous = listScreen[targetIndex];
    if (cellHasMedia(previous)) {
      const imageRef = previous.imageId || previous.imageName;
      const soundRef = previous.soundId || previous.soundName;
      if (imageRef) this.mediaJournal.push({kind: 'release', ref: imageRef, type: 'image'});
      if (soundRef) this.mediaJournal.push({kind: 'release', ref: soundRef, type: 'sound'});
    }

    listScreen[targetIndex] = structuredClone({
      imageName: source.imageName ?? '',
      imageId: source.imageId ?? '',
      imageFile: source.imageFile,
      soundName: source.soundName ?? '',
      soundId: source.soundId ?? '',
      soundFile: source.soundFile,
      goodAnswer: source.goodAnswer ?? false,
      visible: isCellVisible(source),
    });

    if (source.imageId) this.acquire(source.imageId, 'image');
    if (source.soundId) this.acquire(source.soundId, 'sound');
  }

  private acquire(id: string, type: MediaType): void {
    this.mediaJournal.push({kind: 'acquire', ref: id, type});
    this.media.addReference(id).catch(error => console.warn('Référence de média non ajoutée :', error));
  }

  /** Enregistre l'état de la grille pour « Annuler » (`layout` : dimensions à restaurer, par défaut celles des réglages). */
  private saveSnapshot(layout?: {rows: number; cols: number}) {
    const cells = this.screenToModify.values[12];
    const cellsClone: { [key: number]: any } = {};
    for (const key of Object.keys(cells)) {
      cellsClone[Number(key)] = { ...cells[Number(key)] };
    }
    this.undoHistory.push({
      rows: layout?.rows ?? Number(this.screenToModify.values[0]),
      cols: layout?.cols ?? Number(this.screenToModify.values[1]),
      cells: cellsClone,
      journalLength: this.mediaJournal.length,
    });
    if (this.undoHistory.length > this.maxUndoHistory) {
      this.undoHistory.shift();
    }
  }

  get canUndo(): boolean {
    return this.undoHistory.length > 0;
  }

  /**
   * Annule la dernière modification de la grille, médias compris : les libérations
   * différées sont abandonnées et les références ajoutées par une duplication sont rendues.
   */
  undo() {
    const snapshot = this.undoHistory.pop();
    if (!snapshot) return;
    this.screenToModify.values[0] = snapshot.rows;
    this.screenToModify.values[1] = snapshot.cols;
    this.screenToModify.values[12] = snapshot.cells;
    this.pendingCellLayout = null;

    const undone = this.mediaJournal.splice(snapshot.journalLength);
    for (const entry of undone) {
      if (entry.kind === 'acquire') {
        this.media.release(entry.ref, entry.type).catch(error => console.warn('Référence de média non rendue :', error));
      }
    }

    this.activeCellIndex = null;
    this.stimuliOffcanvasReady = false;
    this.resetGridModes();
    this.announce(this.i18n.t('editor.announce.undone'));
  }

  /**
   * Applique les libérations de médias différées (sortie de l'éditeur). À partir de là,
   * l'historique d'annulation n'est plus disponible.
   */
  async commitMediaJournal(): Promise<void> {
    const pending = this.mediaJournal.filter(entry => entry.kind === 'release');
    this.mediaJournal = [];
    this.undoHistory = [];
    for (const entry of pending) {
      try {
        await this.media.release(entry.ref, entry.type);
      } catch (error) {
        console.warn('Libération de média ignorée :', error);
      }
    }
  }

  /** Libération demandée par le panneau de configuration d'une case, différée comme les autres. */
  queueMediaRelease(release: {ref: string, type: MediaType}): void {
    if (release.ref) this.mediaJournal.push({kind: 'release', ref: release.ref, type: release.type});
  }

  /** Programme la libération (à la sortie de l'éditeur) des médias d'une case retirée. */
  private queueCellMediaRelease(cell: any): void {
    if (!cell) return;
    const imageRef = cell.imageId || cell.imageName;
    const soundRef = cell.soundId || cell.soundName;
    if (imageRef) this.mediaJournal.push({kind: 'release', ref: imageRef, type: 'image'});
    if (soundRef) this.mediaJournal.push({kind: 'release', ref: soundRef, type: 'sound'});
  }

  /** Programme la libération de tous les médias d'un écran (changement de type). */
  private queueScreenMediaRelease(screen: screenTypeModel): void {
    const v = screen.values ?? [];
    if (screen.type === instructionScreenConstModel && v[3] !== 'Texte' && (v[8] || v[4])) {
      this.mediaJournal.push({kind: 'release', ref: v[8] || v[4], type: v[3] === 'Video' ? 'video' : v[3] === 'Son' ? 'sound' : 'image'});
    }
    if (screen.type === stimuliScreenConstModel) {
      if (v[13] || v[10]) this.mediaJournal.push({kind: 'release', ref: v[13] || v[10], type: 'sound'});
      for (const cell of Object.values(v[12] ?? {}) as any[]) {
        if (!cell) continue;
        if (cell.imageId || cell.imageName) this.mediaJournal.push({kind: 'release', ref: cell.imageId || cell.imageName, type: 'image'});
        if (cell.soundId || cell.soundName) this.mediaJournal.push({kind: 'release', ref: cell.soundId || cell.soundName, type: 'sound'});
      }
    }
  }

  /** Ouvre la case active dans le panneau de configuration et y place le focus. */
  openOffcanvasStimuli() {
    this.configStimuliOpen = true;
    setTimeout(() => document.getElementById('configStimuliLabel')?.focus());
  }

  /** Fermeture du panneau de configuration : le focus revient sur la case. */
  closeConfigStimuli(): void {
    const index = this.activeCellIndex;
    this.configStimuliOpen = false;
    this.activeCellIndex = null;
    this.stimuliOffcanvasReady = false;
    if (index !== null) {
      this.focusCell(index);
    }
  }

  /**
   * Vérifie, pour une instruction vidéo/son, que le média n'est pas plus long que le délai
   * avant l'écran suivant. Au premier appel un avertissement s'affiche ; un second appel
   * confirme la sortie.
   */
  checkFileDurationAndTimeScreen(){
    if (this.screenToModify.values[0] && this.fileDuration > this.screenToModify.values[1]){
      if (this.showWarningMessage){
        this.showWarningMessage = false;
        this.selectedScreenChange.emit({screen: this.screenToModify, flag: false});
      }else {
        this.showWarningMessage = true;
        setTimeout(() => document.getElementById('duration-warning')?.focus());
      }
    }else {
      this.showWarningMessage = false;
      this.selectedScreenChange.emit({screen: this.screenToModify, flag: false});
    }
  }

  /** Termine l'édition et revient à la liste des écrans. */
  backToScreenList(){
    if (this.screenToModify.type === instructionScreenConstModel && (this.typeFile === 'Video' || this.typeFile === 'Son')){
      this.checkFileDurationAndTimeScreen();
    }else {
      this.selectedScreenChange.emit({screen: this.screenToModify, flag: false});
    }
    this.autoSaveService.autoSave('backToScreenList');
  }

  toggleSwapMode() {
    this.swapMode = !this.swapMode;
    this.swapSourceIndex = null;
    if (this.swapMode) {
      this.duplicateMode = false;
      this.duplicateSourceIndex = null;
      this.pendingDuplicateTarget = null;
      this.deleteMode = false;
      this.multiSelectMode = false;
      this.selectedCells.clear();
      this.releaseActiveCell();
      this.announce(this.i18n.t('editor.announce.swapMode'));
    }
  }

  swapCells(a: number, b: number) {
    const list = this.screenToModify.values[12];
    const tmp = list[a];
    list[a] = list[b];
    list[b] = tmp;
  }

  zoomIn() {
    this.cellSize = Math.min(this.cellSize + 20, this.maxCellSize);
  }

  zoomOut() {
    this.cellSize = Math.max(this.cellSize - 20, this.minCellSize);
  }

  get canZoomIn(): boolean {
    return this.cellSize < this.maxCellSize;
  }

  get canZoomOut(): boolean {
    return this.cellSize > this.minCellSize;
  }

  /** Vrai si un mode d'édition de la grille est actif. */
  anyModeActive(): boolean {
    return this.duplicateMode || this.swapMode || this.multiSelectMode || this.deleteMode;
  }

  /** Consigne affichée (et annoncée) selon le mode actif de la grille. */
  get modeHint(): string {
    if (this.duplicateMode) {
      if (this.duplicateSourceIndex === null) return this.i18n.t('editor.hint.duplicateSource');
      if (this.pendingDuplicateTarget === null) return this.i18n.t('editor.hint.duplicateTarget');
      return '';
    }
    if (this.deleteMode) return this.i18n.t('editor.hint.delete');
    if (this.swapMode) return this.i18n.t(this.swapSourceIndex === null ? 'editor.hint.swapFirst' : 'editor.hint.swapSecond');
    if (this.multiSelectMode) return this.i18n.t('editor.hint.multi', {count: this.selectedCells.size});
    return '';
  }

  /** Désactive tous les modes d'édition de la grille. */
  resetGridModes(): void {
    this.duplicateMode = false;
    this.duplicateSourceIndex = null;
    this.pendingDuplicateTarget = null;
    this.swapMode = false;
    this.swapSourceIndex = null;
    this.deleteMode = false;
    this.multiSelectMode = false;
    this.selectedCells.clear();
    this.pendingDeleteCells = null;
  }

  private announce(message: string): void {
    this.announcement = message;
  }

  protected readonly instructionScreenConstModel = instructionScreenConstModel;
  protected readonly stimuliScreenConstModel = stimuliScreenConstModel;
  protected readonly transitionScreenConstModel = transitionScreenConstModel;
  protected readonly Number = Number;
}
