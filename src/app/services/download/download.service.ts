import {Injectable} from '@angular/core';
import JSZip from 'jszip';
// Appel par l'objet du module (et non par une fonction importée) : les tests peuvent ainsi
// remplacer `FileSaver.saveAs` sans déclencher de vrai téléchargement.
import FileSaver from 'file-saver';
import {SaveService} from '../save/save.service';
import {
  instructionScreenConstKey,
  instructionScreenConstModel,
  instructionScreenConstValue,
  screenTypeModel,
  stimuliScreenConstKey,
  stimuliScreenConstModel,
  stimuliScreenConstValue,
  transitionScreenConstKey,
  transitionScreenConstModel,
  transitionScreenConstValue
} from '../../shared/screenModel';
import {saveModel, saveModelDefault} from '../../shared/saveModel';
import {IndexedDBService} from '../indexedDB/indexed-db.service';
import {exportStimuliCell, normalizeStimuliCell} from '../../shared/stimuli-cells';

/**
 * Média de l'évaluation impossible à lire au moment du téléchargement, ni depuis le fichier
 * gardé en mémoire ni depuis la copie du navigateur (IndexedDB).
 */
export class MediaReadError extends Error {
  /** Numéro (à partir de 1) et nom de l'écran concerné, renseignés par la boucle sur les écrans. */
  screenNumber?: number;
  screenName?: string;

  constructor(readonly fileName: string, cause: unknown) {
    super(`Média illisible : « ${fileName} »`, {cause});
    this.name = 'MediaReadError';
  }
}

@Injectable({
  providedIn: 'root'
})
export class DownloadService {

  constructor(private idbService: IndexedDBService) {
  }

  private async getFileFromIDB(id: string): Promise<Blob | null> {
    if (!id) return null;
    try {
      const entry = await this.idbService.getFile(id);
      return entry.file;
    } catch {
      return null;
    }
  }

  private isValidFile(f: any): f is File | Blob {
    return f instanceof File || f instanceof Blob;
  }

  /**
   * Lit le contenu d'un média à mettre dans l'archive.
   *
   * Le fichier gardé en mémoire est essayé d'abord. Il peut être illisible : un fichier
   * choisi dans une version précédente de l'application, ou avant un rechargement manqué,
   * reste un lien vers le disque, qui échoue si le fichier a été déplacé. La copie du
   * navigateur (`idbId`) est alors utilisée.
   * @returns le contenu, ou `null` si le média n'existe nulle part (il est alors omis, comme avant).
   * @throws MediaReadError si le média existe mais qu'aucune de ses copies ne se lit.
   */
  private async readMedia(inMemory: unknown, idbId: string, fileName: string): Promise<ArrayBuffer | null> {
    let failure: unknown = null;
    if (this.isValidFile(inMemory)) {
      try {
        return await inMemory.arrayBuffer();
      } catch (error) {
        failure = error;
      }
    }
    const stored = await this.getFileFromIDB(idbId);
    if (stored) {
      try {
        return await stored.arrayBuffer();
      } catch (error) {
        failure = error;
      }
    }
    if (failure) throw new MediaReadError(fileName, failure);
    return null;
  }

  /** Rattache une erreur de lecture de média à l'écran qui la contient (numéro et nom). */
  private withScreen(error: unknown, index: number, screen: screenTypeModel): unknown {
    if (error instanceof MediaReadError && error.screenNumber === undefined) {
      error.screenNumber = index + 1;
      error.screenName = screen.name;
    }
    return error;
  }

  /**
   * Génère et télécharge le `.zip` destiné à GazePlay-Learning pour l'évaluation en cours.
   * La promesse se résout une fois l'archive générée (rejette en cas d'erreur).
   */
  async generateEvalZip(saveService: SaveService): Promise<void> {
    const zip = new JSZip();

    const evalData = saveService.dataAuto.listScreens;
    let jsonData: any[] = [];

    for (let i = 0; i < evalData.length; i++) {
      const screen = this.withDefaultValues(evalData[i]);
      try {
        switch (screen.type) {

          case transitionScreenConstModel:
            this.generateTransitionScreen(screen, jsonData, true);
            break;

          case instructionScreenConstModel:
            if (screen.values[3] === "Texte") {
              this.generateInstructionScreenText(screen, jsonData, true);
            } else {
              await this.generateInstructionScreenMedia(screen, jsonData, saveService.getEvalName(), zip, true);
            }
            break;

          case stimuliScreenConstModel:
            await this.generateStimuliScreen(screen, jsonData, saveService.getEvalName(), zip, true);
            break;

          default:
            break;
        }
      } catch (error) {
        throw this.withScreen(error, i, screen);
      }
    }

    zip.file(saveService.getEvalName() + '/evalData.json', JSON.stringify(jsonData, null, 2));
    zip.file(saveService.getEvalName() + '/evalInfo.json', JSON.stringify(this.getInfoEval(saveService), null, 2));

    const content = await zip.generateAsync({type: 'blob'});
    FileSaver.saveAs(content, saveService.getEvalName() + '-gazeplayEval.zip');
  }

  /**
   * `evalInfo.json` du ZIP d'export final (`.zip`) destiné à GazePlay-Learning.
   *
   * Les paramètres globaux sont volontairement ABSENTS de l'export : ce sont des
   * réglages propres à l'éditeur (valeurs pré-remplies à la création d'écran) et non
   * des données d'évaluation. Ils ne sont conservés que dans le `.gpSave`
   * (cf. `getInfoEvalFromSlot`) pour l'aller-retour d'édition.
   */
  getInfoEval(saveService: SaveService) {
    return {
      "Nom de l'évaluation": saveService.getEvalName(),
      "Format choisi": saveService.dataAuto.format,
      "Informations participant": saveService.dataAuto.infoParticipant
    };
  }

  /**
   * Sérialise les paramètres globaux (transition / instruction / stimuli) dans
   * l'`evalInfo.json` du `.gpSave` UNIQUEMENT, sous la forme d'objets nommés que
   * `LoadZipService` sait relire. Le ZIP d'export final n'en contient pas
   * (cf. `getInfoEval`).
   *
   * Sans cette sérialisation, les paramètres globaux étaient perdus au ré-import du
   * `.gpSave` : tout écran ajouté ensuite naissait depuis un tableau global vide, donc
   * avec des `values` indéfinies — silencieusement supprimées par `JSON.stringify`
   * (champs manquants en fin d'écran). Les clés reflètent volontairement celles
   * attendues par `parseGlobal*` du LoadZipService pour garantir l'aller-retour.
   *
   * Chaque tableau reçu est d'abord complété par les valeurs du modèle par défaut :
   * un tableau vide ou partiel (évaluation jamais passée par l'étape des paramètres
   * globaux, `dataAuto` retombé sur son état initial vide, ou fichier issu d'un ancien
   * format) produisait sinon des champs `undefined` que `JSON.stringify` supprime,
   * laissant des objets `{}` — les paramètres globaux n'étaient alors pas enregistrés
   * dans le `.gpSave`.
   */
  private buildGlobalParamsInfo(gt: any[] = [], gi: any[] = [], gs: any[] = []) {
    const t = this.coalesceGlobals(gt, saveModelDefault.globalParamsTransitionScreen);
    const i = this.coalesceGlobals(gi, saveModelDefault.globalParamsInstructionScreen);
    const s = this.coalesceGlobals(gs, saveModelDefault.globalParamsStimuliScreen);
    return {
      globalParamsTransitionScreen: {
        "Mettre un temps avant passage à l'écran suivant": t[0],
        "Combien de temps": t[1],
        "Mettre une croix de fixation": t[2],
        "Mettre un temps de fixation": t[3],
        "Combien de temps de fixation": t[4]
      },
      globalParamsInstructionScreen: {
        "Mettre un temps avant passage à l'écran suivant": i[0],
        "Combien de temps": i[1],
        "Ajouter un media": i[2],
        "Type de media": i[3],
        "Ajouter un bouton pour lancer evaluation": i[4],
        "Combien de temps de fixation": i[5]
      },
      globalParamsStimuliScreen: {
        "Nombre de lignes": s[0],
        "Nombre de colonnes": s[1],
        "Mettre un temps avant passage à l'écran suivant": s[2],
        "Combien de temps": s[3],
        "Combien de temps de fixation": s[4],
        "Choix de sélection": s[5],
        "Combien à sélectionner": s[6],
        "Position stimuli aléatoire": s[7]
      }
    };
  }

  /**
   * Complète `values` avec `defaults` : chaque entrée `null`/`undefined` (ou absente)
   * reprend la valeur par défaut du modèle. Les valeurs légitimes `false`, `0` ou `''`
   * sont conservées (seuls `null`/`undefined` déclenchent le repli).
   */
  private coalesceGlobals(values: any[] = [], defaults: any[]): any[] {
    return defaults.map((def, idx) => values?.[idx] ?? def);
  }

  /** Valeurs par défaut d'un écran selon son type (alignées sur le modèle, avant tout splice). */
  private defaultValuesFor(type: string): any[] {
    switch (type) {
      case transitionScreenConstModel:  return transitionScreenConstValue;
      case instructionScreenConstModel: return instructionScreenConstValue;
      case stimuliScreenConstModel:     return stimuliScreenConstValue;
      default:                          return [];
    }
  }

  /**
   * Renvoie une copie de l'écran dont chaque `values[i]` à `null`/`undefined` est
   * remplacé par la valeur par défaut du modèle.
   *
   * Garantit qu'un modèle pollué (champs perdus lors d'un import antérieur, devenus
   * `null` après un aller-retour localStorage) ne propage jamais de `null` dans
   * `evalData.json` — ce qui rendait l'évaluation inexploitable dans GazePlay-Learning.
   */
  private withDefaultValues(screen: screenTypeModel): screenTypeModel {
    const defaults = this.defaultValuesFor(screen.type);
    const values = structuredClone(screen.values);
    for (let i = 0; i < defaults.length; i++) {
      if (values[i] === undefined || values[i] === null) {
        values[i] = structuredClone(defaults[i]);
      }
    }
    return { ...screen, values } as screenTypeModel;
  }

  generateTransitionScreen(evalData: screenTypeModel, jsonData: any[], zip:boolean = true) {
    const transitionValues = structuredClone(evalData.values);
    const transitionResult = transitionScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = transitionValues[idx];
      return acc;
    }, {} as Record<string, any>);
    let transitionData;
    if (zip) {
      transitionData = {
        Type: transitionScreenConstModel,
        ...transitionResult,
      }
    } else {
      transitionData = {
        Type: transitionScreenConstModel,
        Name: evalData.name,
        ...transitionResult,
      }
    }
    jsonData.push(transitionData);
  }

  generateInstructionScreenText(evalData: screenTypeModel, jsonData: any[], zip:boolean = true) {
    const instructionTextValues = structuredClone(evalData.values);
    instructionTextValues.splice(5, 1);
    const instructionTxtResult = instructionScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = instructionTextValues[idx];
      return acc;
    }, {} as Record<string, any>);
    let instructionTxtData;
    if (zip) {
      instructionTxtData = {
        Type: instructionScreenConstModel,
        ...instructionTxtResult,
      }
    } else {
      instructionTxtData = {
        Type: instructionScreenConstModel,
        Name: evalData.name,
        ...instructionTxtResult,
      }
    }
    jsonData.push(instructionTxtData);
  }

  async generateInstructionScreenMedia(evalData: screenTypeModel, jsonData: any[], evalName: string, zip: JSZip, zipMode: boolean = true) {
    const instructionValues = structuredClone(evalData.values);
    const mediaType = instructionValues[3];

    if (mediaType !== 'Texte' && instructionValues[4]) {
      const idbId = instructionValues[8] || `${evalName}/${instructionValues[4]}`;
      const mediaArrayBuffer = await this.readMedia(instructionValues[5], idbId, instructionValues[4]);
      if (mediaArrayBuffer) {
        const folder = mediaType === 'Image' ? 'images' : mediaType === 'Video' ? 'videos' : 'audio';
        zip.file(evalName + '/' + folder + '/' + instructionValues[4], mediaArrayBuffer);
      }
    }

    instructionValues.splice(5, 1);
    const instructionResult = instructionScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = instructionValues[idx];
      return acc;
    }, {} as Record<string, any>);
    jsonData.push({
      Type: instructionScreenConstModel,
      ...(zipMode ? {} : { Name: evalData.name }),
      ...instructionResult,
    });
  }

  async generateStimuliScreen(evalData: screenTypeModel, jsonData: any[], evalName: string, zip: JSZip, zipMode: boolean = true) {
    const stimuliValues = structuredClone(evalData.values);
    const stimuliList = stimuliValues[12];

    for (const key in stimuliList) {
      const entry = stimuliList[key];
      const entryNameImageFile: string = entry.imageName;
      const entryNameSoundFile: string = entry.soundName;

      const arrayImageFileBuffer = entryNameImageFile
        ? await this.readMedia(entry.imageFile, entry.imageId || `${evalName}/${entryNameImageFile}`, entryNameImageFile)
        : null;
      if (arrayImageFileBuffer) {
        zip.file(evalName + '/images/' + entryNameImageFile, arrayImageFileBuffer);
      }

      const arraySoundFileBuffer = entryNameSoundFile
        ? await this.readMedia(entry.soundFile, entry.soundId || `${evalName}/${entryNameSoundFile}`, entryNameSoundFile)
        : null;
      if (arraySoundFileBuffer) {
        zip.file(evalName + '/audio/' + entryNameSoundFile, arraySoundFileBuffer);
      }

      delete entry.imageFile;
      delete entry.soundFile;
      delete entry.imageId;
      delete entry.soundId;
      // `visible` est exporté dans les deux formats (lu par GazePlay-Learning) ; l'ancien
      // `hidden` est retiré. Dans le .zip, une case non affichée n'est jamais une bonne
      // réponse ; le .gpSave garde la réponse choisie (rétablie si la case est réaffichée).
      if (zipMode) exportStimuliCell(entry); else normalizeStimuliCell(entry);
    }

    const audioArrayBuffer = stimuliValues[10]
      ? await this.readMedia(stimuliValues[11], stimuliValues[13] || `${evalName}/${stimuliValues[10]}`, stimuliValues[10])
      : null;
    if (audioArrayBuffer) {
      zip.file(evalName + '/audio/' + stimuliValues[10], audioArrayBuffer);
    }
    stimuliValues.splice(11, 1);

    const stimuliResult = stimuliScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = stimuliValues[idx];
      return acc;
    }, {} as Record<string, any>);
    jsonData.push({
      Type: stimuliScreenConstModel,
      ...(zipMode ? {} : { Name: evalData.name }),
      ...stimuliResult,
    });
  }

  /**
   * Génère et télécharge le `.gpSave` (archive réimportable) d'une évaluation sauvegardée.
   * @param saveData l'évaluation à convertir en fichier ZIP.
   * @returns `true` si le fichier a été généré, `false` en cas d'erreur (déjà journalisée).
   */
  async generateSlotZip(saveData: saveModel): Promise<boolean> {
    try {
      await this.generateSlotZipOrThrow(saveData);
      return true;
    } catch (err) {
      console.error('[generateSlotZip] erreur:', err);
      return false;
    }
  }

  /**
   * Comme `generateSlotZip`, mais rejette en cas d'erreur, pour que l'appelant puisse
   * nommer le média illisible (`MediaReadError`).
   */
  async generateSlotZipOrThrow(saveData: saveModel): Promise<void> {
    const zip = new JSZip();
    const evalName = saveData.nomEval || 'GazePlayEvalDefaultName';
    const jsonData: any[] = [];

    for (let i = 0; i < saveData.listScreens.length; i++) {
      const screen = this.withDefaultValues(saveData.listScreens[i]);
      try {
        switch (screen.type) {
          case transitionScreenConstModel:
            this.generateTransitionScreen(screen, jsonData, false);
            break;
          case instructionScreenConstModel:
            await this.generateInstructionScreenSlot(screen, jsonData, evalName, zip, false);
            break;
          case stimuliScreenConstModel:
            await this.generateStimuliScreenSlot(screen, jsonData, evalName, zip, false);
            break;
        }
      } catch (error) {
        throw this.withScreen(error, i, screen);
      }
    }

    zip.file(evalName + '/evalData.json', JSON.stringify(jsonData, null, 2));
    zip.file(evalName + '/evalInfo.json', JSON.stringify(this.getInfoEvalFromSlot(saveData), null, 2));

    const content = await zip.generateAsync({type: 'blob'});
    FileSaver.saveAs(content, evalName + '-gazeplayEval.gpSave');
  }

  /**
   * Créé l'objet JSON correspondant à `evalInfo.json` à partir d'une sauvegarde dans un slot.
   * @param saveData l'évaluation dont les données seront extraites.
   */
  getInfoEvalFromSlot(saveData: saveModel) {
    return {
      "Nom de l'évaluation": saveData.nomEval,
      "Format choisi": saveData.format,
      "Informations participant": saveData.infoParticipant,
      ...this.buildGlobalParamsInfo(
        saveData.globalParamsTransitionScreen,
        saveData.globalParamsInstructionScreen,
        saveData.globalParamsStimuliScreen
      )
    };
  }

  async generateInstructionScreenSlot(evalData: screenTypeModel, jsonData: any[], evalName: string, zip: JSZip, zipMode: boolean = true): Promise<void> {
    const values = structuredClone(evalData.values);

    if (values[3] !== 'Texte' && values[4]) {
      const idbId = values[8] || `${evalName}/${values[4]}`;
      const arrayBuffer = await this.readMedia(values[5], idbId, values[4]);
      if (arrayBuffer) {
        const folder = values[3] === 'Image' ? 'images' : values[3] === 'Video' ? 'videos' : 'audio';
        zip.file(`${evalName}/${folder}/${values[4]}`, arrayBuffer);
      }
    }

    values.splice(5, 1);
    const result = instructionScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = values[idx];
      return acc;
    }, {} as Record<string, any>);
    jsonData.push({
      Type: instructionScreenConstModel,
      ...(zipMode ? {} : { Name: evalData.name }),
      ...result
    });
  }

  async generateStimuliScreenSlot(evalData: screenTypeModel, jsonData: any[], evalName: string, zip: JSZip, zipMode: boolean = true): Promise<void> {
    const values = structuredClone(evalData.values);
    const stimuliList = values[12];

    for (const key in stimuliList) {
      const entry = stimuliList[key];

      const image = entry.imageName
        ? await this.readMedia(entry.imageFile, entry.imageId || `${evalName}/${entry.imageName}`, entry.imageName)
        : null;
      if (image) {
        zip.file(`${evalName}/images/${entry.imageName}`, image);
      }

      const sound = entry.soundName
        ? await this.readMedia(entry.soundFile, entry.soundId || `${evalName}/${entry.soundName}`, entry.soundName)
        : null;
      if (sound) {
        zip.file(`${evalName}/audio/${entry.soundName}`, sound);
      }

      delete entry.imageFile;
      delete entry.soundFile;
      if (zipMode) exportStimuliCell(entry); else normalizeStimuliCell(entry);
    }

    const globalAudio = values[10]
      ? await this.readMedia(values[11], values[13] || `${evalName}/${values[10]}`, values[10])
      : null;
    if (globalAudio) {
      zip.file(`${evalName}/audio/${values[10]}`, globalAudio);
    }

    values.splice(11, 1);
    if (values[12] !== undefined) {
      values.splice(12, 1);
    }

    const result = stimuliScreenConstKey.reduce((acc, key, idx) => {
      acc[key] = values[idx];
      return acc;
    }, {} as Record<string, any>);
    jsonData.push({
      Type: stimuliScreenConstModel,
      ...(zipMode ? {} : { Name: evalData.name }),
      ...result
    });
  }
}

