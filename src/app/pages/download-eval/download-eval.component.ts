import {Component, inject, OnInit} from '@angular/core';
import {Router} from '@angular/router';
import {SaveService} from '../../services/save/save.service';
import {DownloadService, MediaReadError} from '../../services/download/download.service';
import {FlashService} from '../../services/flash-message/flash.service';
import {
  instructionScreenConstModel,
  screenTypeModel,
  stimuliScreenConstModel,
  transitionScreenConstModel
} from '../../shared/screenModel';
import {I18nService, TranslationKey} from '../../core/i18n/i18n.service';
import {TranslatePipe} from '../../core/i18n/translate.pipe';
import {findUnsupportedMedia, UnsupportedMedia} from '../../core/media/media-formats';
import {ConfirmService} from '../../shared/ui/confirm-dialog/confirm-dialog.component';
import {cellHasMedia, countVisibleCells, isCellVisible, summarizeStimuliCells} from '../../shared/stimuli-cells';

/** Point de vigilance affiché avant l'export (non bloquant). */
export interface ExportCheck {
  level: 'warning' | 'info';
  message: string;
}

/**
 * Étape 5 : récapitulatif, vérifications et export.
 *
 * - « Télécharger » produit un `.gpSave` (sauvegarde réimportable dans GazePlay Eval) ;
 * - « Exporter » produit le `.zip` lu par GazePlay-Learning.
 * Les vérifications sont indicatives. Les médias dans un format que Learning ne lit pas sont
 * listés et l'export du `.zip` demande alors une confirmation (Learning a ses propres contrôles) ;
 * le `.gpSave` n'est pas concerné.
 */
@Component({
  selector: 'app-download-eval',
  imports: [TranslatePipe],
  templateUrl: './download-eval.component.html',
  standalone: true,
  styleUrl: './download-eval.component.css'
})
export class DownloadEvalComponent implements OnInit {
  private readonly i18n = inject(I18nService);
  private readonly confirmService = inject(ConfirmService);
  /** Vrai pendant la fenêtre de confirmation (un second clic n'en ouvre pas une autre). */
  private confirming = false;

  /** Action en cours (affiche un indicateur et désactive les boutons). */
  busy: 'export' | 'download' | null = null;
  checks: ExportCheck[] = [];
  /** Médias non lus par GazePlay-Learning : l'export `.zip` demande une confirmation. */
  unsupportedMedia: UnsupportedMedia[] = [];

  constructor(private saveService: SaveService,
              private downloadService: DownloadService,
              private router: Router,
              private flashService: FlashService) {
  }

  ngOnInit(): void {
    const screens = this.saveService.dataAuto.listScreens ?? [];
    this.checks = this.computeChecks(screens);
    this.unsupportedMedia = findUnsupportedMedia(screens);
  }

  unsupportedLabel(media: UnsupportedMedia): string {
    const label = this.i18n.t('download.check.label', {
      name: media.screenName || this.i18n.t('download.check.fallbackName', {n: media.screenIndex + 1}),
    });
    return this.i18n.t('download.unsupported.item', {label, name: media.fileName});
  }

  get evalName(): string {
    return this.saveService.getEvalName();
  }

  get format(): string {
    return this.saveService.dataAuto.format === 'Csv&Xlsx'
      ? this.i18n.t('infoEval.format.both')
      : (this.saveService.dataAuto.format ?? '').toUpperCase();
  }

  get participantFields(): string[] {
    return (this.saveService.dataAuto.infoParticipant ?? []).filter(field => !!field?.trim());
  }

  /** Nombre d'écrans par type, pour le récapitulatif. */
  get screenCounts(): {transition: number, instruction: number, stimuli: number, total: number} {
    const screens = this.saveService.dataAuto.listScreens ?? [];
    return {
      transition: screens.filter(s => s.type === transitionScreenConstModel).length,
      instruction: screens.filter(s => s.type === instructionScreenConstModel).length,
      stimuli: screens.filter(s => s.type === stimuliScreenConstModel).length,
      total: screens.length,
    };
  }

  async goExport(): Promise<void> {
    if (this.busy || this.confirming) return;
    if (this.unsupportedMedia.length > 0 && !await this.confirmUnsupportedExport()) return;
    this.busy = 'export';
    try {
      await this.downloadService.generateEvalZip(this.saveService);
      this.flashService.show('success', this.i18n.t('download.export.success'));
    } catch (error) {
      console.error('Export impossible :', error);
      this.flashService.show('error', this.errorMessage(error, 'download.export.error', 'download.export.mediaError'));
    } finally {
      this.busy = null;
    }
  }

  /**
   * Demande confirmation avant d'exporter un `.zip` contenant des fichiers que GazePlay-Learning
   * ne lit pas (ils peuvent y être refusés ou ne pas s'afficher).
   * @returns `true` si l'utilisateur confirme l'export.
   */
  private async confirmUnsupportedExport(): Promise<boolean> {
    this.confirming = true;
    try {
      const names = [...new Set(this.unsupportedMedia.map(media => media.fileName))].join(', ');
      return await this.confirmService.confirm({
        title: this.i18n.t('download.unsupported.confirm.title'),
        message: [
          this.i18n.t('download.unsupported.confirm.message1', {count: this.unsupportedMedia.length, names}),
          this.i18n.t('download.unsupported.confirm.message2'),
        ],
        confirmLabel: this.i18n.t('download.unsupported.confirm.confirm'),
        tone: 'warning',
      });
    } finally {
      this.confirming = false;
    }
  }

  async goDownload(): Promise<void> {
    if (this.busy) return;
    this.busy = 'download';
    try {
      await this.downloadService.generateSlotZipOrThrow({
        ...this.saveService.dataAuto,
        createdAt: new Date().toISOString(),
        version: 1
      });
      this.flashService.show('success', this.i18n.t('download.backup.success'));
    } catch (error) {
      console.error('Téléchargement du .gpSave impossible :', error);
      this.flashService.show('error', this.errorMessage(error, 'download.backup.error', 'download.backup.mediaError'));
    } finally {
      this.busy = null;
    }
  }

  /**
   * Message d'échec d'un téléchargement : nomme le fichier et l'écran quand un média n'a pas
   * pu être lu, sinon message général.
   */
  private errorMessage(error: unknown, generalKey: TranslationKey, mediaKey: TranslationKey): string {
    if (!(error instanceof MediaReadError)) return this.i18n.t(generalKey);
    const screen = error.screenName
      || (error.screenNumber ? this.i18n.t('download.check.fallbackName', {n: error.screenNumber}) : '');
    return this.i18n.t(mediaKey, {
      name: error.fileName,
      screen: this.i18n.t('download.check.label', {name: screen}),
    });
  }

  backToCreateEval(){
    this.router.navigate(['/create-eval']);
  }

  /** Détecte les écrans probablement incomplets (l'export reste possible). */
  computeChecks(screens: screenTypeModel[]): ExportCheck[] {
    const checks: ExportCheck[] = [];
    if (screens.length === 0) {
      checks.push({level: 'warning', message: this.i18n.t('download.check.noScreens')});
    }
    if (!this.saveService.dataAuto.nomEval) {
      checks.push({level: 'info', message: this.i18n.t('download.check.noName')});
    }
    screens.forEach((screen, index) => {
      const label = this.i18n.t('download.check.label', {name: screen.name || this.i18n.t('download.check.fallbackName', {n: index + 1})});
      const values = screen.values ?? [];
      if (screen.type === instructionScreenConstModel && values[2] && !values[4]) {
        checks.push({
          level: 'warning',
          message: this.i18n.t(values[3] === 'Texte' ? 'download.check.noText' : 'download.check.noFile', {label}),
        });
      }
      if (screen.type === stimuliScreenConstModel) {
        const cells = Object.values(values[12] ?? {}) as any[];
        if (countVisibleCells(values[12], values[0], values[1]) === 0) {
          checks.push({level: 'warning', message: this.i18n.t('download.check.noVisibleCell', {label})});
        } else if (!cells.some(cell => isCellVisible(cell) && cellHasMedia(cell))) {
          checks.push({level: 'warning', message: this.i18n.t('download.check.emptyCells', {label})});
        } else {
          const visibleEmpty = summarizeStimuliCells(values[12], values[0], values[1]).visibleEmpty;
          if (visibleEmpty > 0) {
            checks.push({level: 'warning', message: this.i18n.t('download.check.visibleEmptyCells', {label, count: visibleEmpty})});
          }
        }
        if (values[9] && !values[10]) {
          checks.push({level: 'warning', message: this.i18n.t('download.check.noScreenSound', {label})});
        }
      }
    });
    return checks;
  }
}
