import {I18nService, TranslationKey} from '../core/i18n/i18n.service';

/** Groupe de réglages d'un écran de stimuli (barre « Réglages de l'écran » de l'éditeur). */
export type StimuliSettingGroup = 'grid' | 'next' | 'selection' | 'fixation' | 'behaviour' | 'sound';

/** Groupes de réglages, dans l'ordre de la barre de l'éditeur et de l'aperçu de l'étape 4. */
export const STIMULI_SETTING_GROUPS: readonly {key: StimuliSettingGroup, label: TranslationKey}[] = [
  {key: 'grid', label: 'editor.chip.grid'},
  {key: 'next', label: 'editor.chip.next'},
  {key: 'selection', label: 'editor.chip.selection'},
  {key: 'fixation', label: 'editor.chip.fixation'},
  {key: 'behaviour', label: 'editor.chip.behaviour'},
  {key: 'sound', label: 'editor.chip.sound'},
];

/**
 * Valeur lisible d'un groupe de réglages d'un écran de stimuli, d'après ses `values`
 * positionnelles ([0] lignes [1] colonnes [2] délai ? [3] durée [4] fixation [5] choix
 * [6] nombre [7] aléatoire [8] cacher [9] son ? [10] nom du son).
 */
export function stimuliSettingSummary(values: unknown[] | null | undefined, group: StimuliSettingGroup, i18n: I18nService): string {
  const v: any[] = Array.isArray(values) ? values : [];
  const t = (key: TranslationKey, params?: Record<string, string | number>) => i18n.t(key, params);
  const seconds = (value: unknown) => t('editor.summary.seconds', {n: String(value ?? '').replace('.', i18n.language() === 'fr' ? ',' : '.')});
  switch (group) {
    case 'grid':
      return t('editor.summary.grid', {rows: v[0] ?? '', cols: v[1] ?? ''});
    case 'next':
      return v[2] ? seconds(v[3]) : t('editor.summary.noLimit');
    case 'selection':
      return t('editor.summary.selection', {
        count: v[6] ?? '',
        choice: t(v[5] === 'BonneReponse' ? 'editor.selectionChoice.good' : 'editor.selectionChoice.all'),
      });
    case 'fixation':
      return seconds(v[4]);
    case 'behaviour':
      return t('editor.summary.behaviour', {
        order: t(v[7] ? 'editor.summary.random' : 'editor.summary.fixedOrder'),
        after: t(v[8] ? 'editor.summary.hideAfter' : 'editor.summary.keepAfter'),
      });
    case 'sound':
      return v[9] && v[10] ? String(v[10]) : t('editor.summary.none');
  }
}
