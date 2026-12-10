/**
 * Contenu du lexique : termes employés dans GazePlay-Eval et leur explication.
 *
 * Comme les pages du guide, ce contenu rédactionnel a une version par langue (le français
 * reste la référence) ; les textes de l'interface de la page passent, eux, par les
 * dictionnaires `fr.ts` / `en.ts`. Chaque entrée doit avoir ses deux versions
 * (vérifié par `lexique.component.spec.ts`). L'ordre du tableau est indifférent : la page
 * trie les termes par ordre alphabétique dans la langue affichée.
 */

/** Page du guide (route `/guide/<page>`) et section à afficher. */
export interface LexiqueGuideLink {
  page: '' | 'creation' | 'sauvegardes' | 'imports' | 'options' | 'depannage';
  section?: string;
}

export interface LexiqueText {
  term: string;
  definition: string;
}

export interface LexiqueEntry {
  /** Identifiant stable (ancre `#term-<id>`), indépendant de la langue. */
  id: string;
  fr: LexiqueText;
  en: LexiqueText;
  /** Identifiants d'autres termes du lexique (« Voir aussi »). */
  related?: string[];
  /** Section du guide qui détaille le sujet. */
  guide?: LexiqueGuideLink;
}

export const LEXIQUE_ENTRIES: readonly LexiqueEntry[] = [
  // ─── GazePlay et évaluation ─────────────────────────────────────────────
  {
    id: 'eye-tracking',
    fr: {
      term: 'Oculométrie (eye-tracking)',
      definition: 'Technique qui mesure l\'endroit où une personne pose son regard sur l\'écran, à l\'aide d\'un appareil appelé oculomètre (eye-tracker). GazePlay-Learning l\'utilise pour que le participant réponde avec les yeux (commande oculaire) : regarder un élément suffisamment longtemps revient à le sélectionner.',
    },
    en: {
      term: 'Eye tracking',
      definition: 'A technique that measures where a person is looking on the screen, using a device called an eye tracker. GazePlay-Learning uses it so that the participant can answer with their eyes (eye-gaze control): looking at an element for long enough selects it.',
    },
    related: ['fixation-duration', 'gazeplay-learning'],
  },
  {
    id: 'gazeplay-learning',
    fr: {
      term: 'GazePlay-Learning',
      definition: 'Logiciel de la suite GazePlay permettant la passation des évaluations créées dans GazePlay-Eval. On y ouvre le fichier .zip exporté à l\'étape 5 « Téléchargement et export » : GazePlay-Learning affiche les écrans au participant et enregistre les résultats. Son mode « Jeux » propose par ailleurs de nombreux mini-jeux d\'entraînement à la commande oculaire, pédagogiques ou divertissants, toujours ludiques.',
    },
    en: {
      term: 'GazePlay-Learning',
      definition: 'The GazePlay software used to run the assessments created in GazePlay-Eval. You open in it the .zip file exported at step 5 “Download and export”: GazePlay-Learning shows the screens to the participant and records the results. Its “Games” mode also offers many mini-games to practise eye-gaze control, educational or entertaining, always playful.',
    },
    related: ['zip', 'session'],
    guide: {page: 'imports', section: 'formats'},
  },
  {
    id: 'evaluation',
    fr: {
      term: 'Évaluation',
      definition: 'Suite d\'écrans (instructions, grilles de stimuli, transitions) qu\'un participant parcourt du regard dans GazePlay-Learning. Elle se crée en 5 étapes : informations, participant, mode et paramètres, création des écrans, téléchargement et export.',
    },
    en: {
      term: 'Assessment',
      definition: 'A series of screens (instructions, stimulus grids, transitions) that a participant goes through with their eyes in GazePlay-Learning. It is created in 5 steps: information, participant, mode and settings, screen creation, download and export.',
    },
    related: ['screen', 'current-evaluation'],
    guide: {page: 'creation'},
  },
  {
    id: 'current-evaluation',
    fr: {
      term: 'Évaluation en cours',
      definition: 'Évaluation sur laquelle vous travaillez dans cet onglet du navigateur. Elle est enregistrée automatiquement et peut être reprise depuis l\'accueil (« Reprendre cette évaluation »). Si elle est liée à un emplacement, ses modifications y sont aussi reportées.',
    },
    en: {
      term: 'Assessment in progress',
      definition: 'The assessment you are working on in this browser tab. It is saved automatically and can be resumed from the home page (“Resume this assessment”). If it is linked to a slot, its changes are also copied there.',
    },
    related: ['auto-save', 'slot', 'tab'],
    guide: {page: 'sauvegardes', section: 'auto-save'},
  },
  {
    id: 'session',
    fr: {
      term: 'Passation',
      definition: 'Moment où un participant réalise l\'évaluation dans GazePlay-Learning. Chaque passation produit des fichiers de résultats, au format choisi à l\'étape 1 « Informations de l\'évaluation » dans GazePlay-Eval.',
    },
    en: {
      term: 'Session',
      definition: 'The moment when a participant takes the assessment in GazePlay-Learning. Each session produces result files, in the format chosen at step 1 “Assessment information” in GazePlay-Eval.',
    },
    related: ['participant', 'results-format'],
  },
  {
    id: 'participant',
    fr: {
      term: 'Participant',
      definition: 'La personne évaluée. Les informations la concernant (« champs participant ») sont à renseigner dans GazePlay-Learning au début de chaque passation.',
    },
    en: {
      term: 'Participant',
      definition: 'The person being assessed. The information about them (“participant fields”) is filled in in GazePlay-Learning at the start of each session.',
    },
    related: ['participant-field', 'session'],
  },
  {
    id: 'participant-field',
    fr: {
      term: 'Champ participant',
      definition: 'Information à renseigner sur le participant au début de chaque passation, par exemple nom, prénom, âge ou classe. Vous choisissez les champs et leur ordre à l\'étape 2 « Informations du participant », qui est facultative. Ces données restent sur l\'ordinateur utilisé et figurent dans les fichiers de résultats produits à la fin de chaque passation.',
    },
    en: {
      term: 'Participant field',
      definition: 'Information to fill in about the participant at the start of each session, for example surname, first name, age or class. You choose the fields and their order at step 2 “Participant information”, which is optional. This data stays on the computer used and appears in the result files produced at the end of each session.',
    },
    related: ['participant'],
    guide: {page: 'creation', section: 'info-participant'},
  },
  {
    id: 'results-format',
    fr: {
      term: 'Format des résultats',
      definition: 'Format des fichiers de résultats produits par GazePlay-Learning après chaque passation : CSV, XLSX ou les deux (recommandé). Il se choisit à l\'étape 1.',
    },
    en: {
      term: 'Results format',
      definition: 'The format of the results files produced by GazePlay-Learning after each session: CSV, XLSX or both (recommended). It is chosen at step 1.',
    },
    related: ['csv', 'xlsx'],
  },
  {
    id: 'csv',
    fr: {
      term: 'CSV',
      definition: '« Comma-Separated Values » : fichier texte où les valeurs sont séparées par un caractère (virgule ou point-virgule). Léger et universel, il s\'ouvre dans tous les tableurs et logiciels d\'analyse. Concerne les fichiers de résultats.',
    },
    en: {
      term: 'CSV',
      definition: '“Comma-Separated Values”: a text file in which values are separated by a character (comma or semicolon). Light and universal, it opens in any spreadsheet or analysis software. Applies to the result files.',
    },
    related: ['results-format', 'xlsx'],
  },
  {
    id: 'xlsx',
    fr: {
      term: 'XLSX',
      definition: 'Format de classeur de Microsoft Excel, lu aussi par LibreOffice Calc ou Google Sheets. Concerne les fichiers de résultats.',
    },
    en: {
      term: 'XLSX',
      definition: 'The Microsoft Excel workbook format, also read by LibreOffice Calc or Google Sheets. Applies to the result files.',
    },
    related: ['results-format', 'csv'],
  },

  // ─── Création ───────────────────────────────────────────────────────────
  {
    id: 'creation-mode',
    fr: {
      term: 'Mode manuel / mode automatique',
      definition: 'Les deux façons de construire les écrans, proposées à l\'étape 3 « Mode et paramètres ». En mode manuel (recommandé), vous définissez des paramètres globaux puis créez chaque écran vous-même. Le mode automatique, qui générera lui-même les écrans, est en cours de développement et n\'est pas encore disponible.',
    },
    en: {
      term: 'Manual mode / automatic mode',
      definition: 'The two ways of building the screens, offered at step 3 “Mode and settings”. In manual mode (recommended), you define global settings and then create each screen yourself. Automatic mode, which will generate the screens itself, is under development and not yet available.',
    },
    related: ['global-settings'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'global-settings',
    fr: {
      term: 'Paramètres globaux',
      definition: 'Réglages par défaut définis à l\'étape 3 « Mode et paramètres » pour chaque type d\'écran (transition, instruction, stimuli). À l\'étape 4 « Création des écrans », ils pré-remplissent chaque nouvel écran. Si vous modifiez plus tard les paramètres globaux, les écrans déjà créés ne changent pas. Les réglages de chaque écran peuvent être ajustés individuellement à l\'étape 4.',
    },
    en: {
      term: 'Global settings',
      definition: 'Default settings defined at step 3 “Mode and settings” for each type of screen (transition, instruction, stimuli). At step 4 “Screen creation”, they pre-fill each new screen. If you change the global settings later, the screens already created do not change. The settings of each screen can be adjusted individually at step 4.',
    },
    related: ['screen', 'creation-mode'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'screen',
    fr: {
      term: 'Écran',
      definition: 'Une page de l\'évaluation, affichée au participant pendant la passation dans GazePlay-Learning. Il en existe trois types : instruction, stimuli et transition. Dans GazePlay-Eval, les écrans se créent et s\'ordonnent à l\'étape 4 « Création des écrans », et chacun se modifie dans l\'éditeur d\'écran.',
    },
    en: {
      term: 'Screen',
      definition: 'A page of the assessment, shown to the participant during the session in GazePlay-Learning. There are three types: instruction, stimuli and transition. In GazePlay-Eval, screens are created and ordered at step 4 “Screen creation”, and each one is edited in the screen editor.',
    },
    related: ['instruction-screen', 'stimuli-screen', 'transition-screen', 'screen-editor'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'screen-editor',
    fr: {
      term: 'Éditeur d\'écran',
      definition: 'Page de GazePlay-Eval où l\'on modifie un écran, ouverte depuis l\'étape 4 « Création des écrans » (bouton « Modifier cet écran » ou double-clic sur l\'écran). On y règle l\'écran et, pour un écran de stimuli, sa grille et ses cases. « Terminer et revenir à la liste » enregistre les modifications et ramène à la liste des écrans.',
    },
    en: {
      term: 'Screen editor',
      definition: 'The GazePlay-Eval page where you edit a screen, opened from step 4 “Screen creation” (“Edit this screen” button or double-click on the screen). There you set up the screen and, for a stimulus screen, its grid and cells. “Finish and return to the list” saves the changes and takes you back to the list of screens.',
    },
    related: ['screen', 'stimuli-screen', 'cell'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'instruction-screen',
    fr: {
      term: 'Écran d\'instruction',
      definition: 'Écran qui donne une consigne au participant sous forme de texte, d\'image, de vidéo ou de son. Il peut comporter un bouton de lancement.',
    },
    en: {
      term: 'Instruction screen',
      definition: 'A screen that gives the participant an instruction as text, an image, a video or a sound. It can include a start button.',
    },
    related: ['instruction', 'start-button', 'media'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'instruction',
    fr: {
      term: 'Consigne',
      definition: 'Ce que l\'on demande au participant de faire, par exemple « Regarde le chat ». Elle est présentée par un écran d\'instruction, ou énoncée par le son d\'un écran de stimuli.',
    },
    en: {
      term: 'Instruction',
      definition: 'What the participant is asked to do, for example “Look at the cat”. It is presented by an instruction screen, or spoken by the sound of a stimulus screen.',
    },
    related: ['instruction-screen', 'screen-sound'],
  },
  {
    id: 'stimuli-screen',
    fr: {
      term: 'Écran de stimuli',
      definition: 'Écran affichant une grille de cases (images et/ou sons) que le participant regarde pour répondre pendant la passation. Dans GazePlay-Eval, l\'éditeur d\'écran permet notamment d\'en régler la taille de la grille, le nombre de stimuli à valider, les cases prises en compte et le temps maximum.',
    },
    en: {
      term: 'Stimulus screen',
      definition: 'A screen showing a grid of cells (images and/or sounds) that the participant looks at to answer during the session. In GazePlay-Eval, the screen editor lets you set in particular the size of the grid, the number of stimuli to validate, the cells taken into account and the maximum time.',
    },
    related: ['stimulus', 'grid', 'validate'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'transition-screen',
    fr: {
      term: 'Écran de transition',
      definition: 'Pause entre deux autres écrans, qui laisse le temps d\'intégrer l\'information précédente. Elle peut afficher une croix de fixation pour ramener le regard du participant au centre de l\'écran.',
    },
    en: {
      term: 'Transition screen',
      definition: 'A pause between two other screens, which leaves time to take in the previous information. It can show a fixation cross to bring the participant\'s gaze back to the centre of the screen.',
    },
    related: ['fixation-cross', 'next-delay'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'stimulus',
    fr: {
      term: 'Stimulus (pluriel : stimuli)',
      definition: 'Élément présenté au participant dans le but de provoquer une réponse : ici, le contenu d\'une case de la grille (image et/ou son) affichée sur les écrans de stimuli. Le participant sélectionne un stimulus en le regardant pendant la durée de fixation.',
    },
    en: {
      term: 'Stimulus (plural: stimuli)',
      definition: 'An element presented to the participant in order to trigger an answer: here, the content of a grid cell (image and/or sound) shown on stimulus screens. The participant selects a stimulus by looking at it for the fixation duration.',
    },
    related: ['cell', 'validate', 'fixation-duration'],
  },
  {
    id: 'grid',
    fr: {
      term: 'Grille',
      definition: 'Sur un écran de stimuli : disposition des cases en lignes et en colonnes. Sa taille se règle dans les réglages de l\'écran (bouton « Grille » de l\'éditeur d\'écran).',
    },
    en: {
      term: 'Grid',
      definition: 'On a stimulus screen: the layout of the cells in rows and columns. Its size is set in the screen settings (“Grid” button of the screen editor).',
    },
    related: ['cell', 'grid-tools', 'stimuli-screen', 'screen-editor'],
  },
  {
    id: 'grid-tools',
    fr: {
      term: 'Outils de la grille',
      definition: 'Boutons placés au-dessus de la grille dans l\'éditeur d\'un écran de stimuli. « Dupliquer » copie une case vers une autre case ou un emplacement vide ; « Échanger » intervertit deux cases, ou déplace une case vers un emplacement vide ; « Sélection multiple » permet de choisir plusieurs cases puis de les supprimer ensemble ; « Supprimer » transforme la case choisie en emplacement vide, après confirmation. Les cases choisies pour une suppression sont entourées et cochées. « Annuler » revient sur les dernières actions tant que vous restez dans l\'écran. Chaque outil s\'utilise aussi au clavier (flèches et Entrée).',
    },
    en: {
      term: 'Grid tools',
      definition: 'The buttons above the grid in the editor of a stimulus screen. “Duplicate” copies a cell to another cell or to an empty slot; “Swap” swaps two cells, or moves a cell to an empty slot; “Multiple selection” lets you choose several cells and then delete them together; “Delete” turns the chosen cell into an empty slot, after a confirmation. The cells chosen for deletion are outlined and ticked. “Undo” reverts the last actions as long as you stay in the screen. Each tool can also be used with the keyboard (arrows and Enter).',
    },
    related: ['grid', 'cell', 'empty-slot', 'screen-editor'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'cell',
    fr: {
      term: 'Case',
      definition: 'Zone de la grille d\'un écran de stimuli, que le participant sélectionne du regard pendant la passation. Une case peut contenir une image, un son, les deux, ou rien, et elle est marquée comme bonne ou mauvaise réponse. « Afficher la case » (Oui / Non) indique si elle apparaît pendant la passation, qu\'elle contienne ou non des médias : une nouvelle case est vide et sur « Oui ». Une case non affichée est hachurée dans l\'éditeur d\'écran ; elle garde sa place dans la grille (utile pour décaler les images, si les stimuli ne sont pas placés aléatoirement), le participant ne peut pas la sélectionner et elle ne compte jamais comme bonne réponse. Une case supprimée devient un emplacement vide. Le nombre de cases à sélectionner ne peut pas dépasser le nombre de cases affichées. Une case se configure dans le panneau qui s\'ouvre quand on la sélectionne dans l\'éditeur d\'écran.',
    },
    en: {
      term: 'Cell',
      definition: 'An area of the grid of a stimulus screen, which the participant selects with their eyes during the session. A cell can contain an image, a sound, both, or nothing, and it is marked as a correct or wrong answer. “Display the cell” (Yes / No) says whether it appears during the session, whether or not it contains media: a new cell is empty and set to “Yes”. A cell that is not displayed is hatched in the screen editor; it keeps its place in the grid (useful to shift the images, if the stimuli are not placed randomly), the participant cannot select it and it never counts as a correct answer. A deleted cell becomes an empty slot. The number of cells to select cannot exceed the number of displayed cells. A cell is set up in the panel that opens when you select it in the screen editor.',
    },
    related: ['grid', 'correct-answer', 'empty-slot', 'grid-tools', 'random-position', 'crop', 'screen-editor'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'empty-slot',
    fr: {
      term: 'Emplacement vide',
      definition: 'Ce que devient une case supprimée dans l\'éditeur d\'écran (outil « Supprimer ») : un emplacement de la grille sans case, entouré de pointillés. Rien n\'y est affiché pendant la passation et le participant ne peut pas le sélectionner. Une ligne ou une colonne qui ne contient plus que des emplacements vides est retirée de la grille. Pour remettre une case à cet endroit, ouvrez l\'emplacement et choisissez « Transformer en case ». À ne pas confondre avec une case non affichée, que l\'on garde (avec ses médias et sa réponse) pour décaler les images.',
    },
    en: {
      term: 'Empty slot',
      definition: 'What a deleted cell becomes in the screen editor (“Delete” tool): a place in the grid without a cell, with a dotted outline. Nothing is shown there during the session and the participant cannot select it. A row or a column that only contains empty slots is removed from the grid. To put a cell back there, open the slot and choose “Turn into a cell”. Not to be confused with a cell that is not displayed, which is kept (with its media and answer) to shift the images.',
    },
    related: ['cell', 'grid', 'grid-tools', 'random-position', 'screen-editor'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'correct-answer',
    fr: {
      term: 'Bonne réponse / mauvaise réponse',
      definition: 'Marque donnée à chaque case dans l\'éditeur d\'écran (écrans de stimuli) : une coche verte signale une bonne réponse, une croix rouge une mauvaise réponse. Si vous avez choisi « Cases prises en compte : Bonnes réponses », seules les bonnes réponses comptent pour valider l\'écran pendant la passation.',
    },
    en: {
      term: 'Correct answer / wrong answer',
      definition: 'The mark given to each cell in the screen editor (stimulus screens): a green tick shows a correct answer, a red cross a wrong answer. If you chose “Cells taken into account: Correct answers”, only correct answers count to validate the screen during the session.',
    },
    related: ['counted-cells', 'cell'],
  },
  {
    id: 'counted-cells',
    fr: {
      term: 'Cases prises en compte (Tout / Bonnes réponses)',
      definition: 'Règle de validation d\'un écran de stimuli. « Tout » : pendant la passation, toute case sélectionnée par le participant compte dans le nombre de réponses exigées pour passer à l\'écran suivant. « Bonnes réponses » : seules les cases marquées comme bonnes réponses comptent.',
    },
    en: {
      term: 'Cells taken into account (All / Correct answers)',
      definition: 'The validation rule of a stimulus screen. “All”: during the session, any cell selected by the participant counts towards the number of answers required to move to the next screen. “Correct answers”: only cells marked as correct answers count.',
    },
    related: ['correct-answer', 'validate'],
    guide: {page: 'creation', section: 'create-eval'},
  },
  {
    id: 'validate',
    fr: {
      term: 'Valider un stimulus',
      definition: 'Revient à sélectionner le stimulus du regard : le participant doit regarder la case pendant la « durée de fixation pour valider ». Quand le nombre de stimuli à valider est atteint pour cet écran, GazePlay-Learning passe à l\'écran suivant.',
    },
    en: {
      term: 'Validate a stimulus',
      definition: 'Amounts to selecting the stimulus with the eyes: the participant must look at the cell for the “fixation time to validate”. When the number of stimuli to validate is reached for this screen, GazePlay-Learning moves to the next screen.',
    },
    related: ['fixation-duration', 'counted-cells', 'max-time'],
  },
  {
    id: 'fixation-duration',
    fr: {
      term: 'Durée de fixation',
      definition: 'Temps pendant lequel le participant doit garder le regard sur un élément (case, bouton de lancement, croix de fixation) pour qu\'il soit pris en compte. Comme toutes les durées de GazePlay-Eval, elle s\'exprime en secondes, au dixième près (par exemple 1,5).',
    },
    en: {
      term: 'Fixation duration',
      definition: 'How long the participant must keep looking at an element (cell, start button, fixation cross) for it to be taken into account. Like all durations in GazePlay-Eval, it is expressed in seconds, to the nearest tenth (for example 1.5).',
    },
    related: ['eye-tracking', 'validate', 'fixation-cross', 'start-button'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'fixation-cross',
    fr: {
      term: 'Croix de fixation',
      definition: 'Croix « + » affichée au centre d\'un écran de transition pendant la passation, pour inciter le participant à y amener son regard avant l\'apparition de l\'écran suivant. Avec l\'option « Imposer un temps de fixation », le participant doit la regarder pendant la durée de fixation choisie. La croix de fixation est facultative et se règle dans GazePlay-Eval.',
    },
    en: {
      term: 'Fixation cross',
      definition: 'A “+” cross shown in the centre of a transition screen during the session, to encourage the participant to bring their gaze there before the next screen appears. With the “Require a fixation time” option, the participant must look at it for the chosen fixation time. The fixation cross is optional and is set in GazePlay-Eval.',
    },
    related: ['transition-screen', 'fixation-duration'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'start-button',
    fr: {
      term: 'Bouton de lancement',
      definition: 'Bouton affiché sur un écran d\'instruction si l\'option est choisie dans GazePlay-Eval : pendant la passation, le participant le fixe du regard pendant la « durée de fixation du bouton » pour démarrer l\'évaluation.',
    },
    en: {
      term: 'Start button',
      definition: 'A button shown on an instruction screen if the option is chosen in GazePlay-Eval: during the session, the participant looks at it for the “button fixation duration” to start the assessment.',
    },
    related: ['instruction-screen', 'fixation-duration'],
    guide: {page: 'creation', section: 'setup-eval'},
  },
  {
    id: 'next-delay',
    fr: {
      term: 'Délai avant l\'écran suivant',
      definition: 'Temps pendant lequel un écran de transition ou d\'instruction reste affiché avant de passer à l\'écran suivant. Cette durée n\'est demandée que lorsque l\'option « Passer automatiquement à l\'écran suivant après un délai » est choisie. Si une vidéo ou un son dure plus longtemps que ce délai, un message propose de l\'ajuster.',
    },
    en: {
      term: 'Delay before the next screen',
      definition: 'How long a transition or instruction screen stays displayed before moving to the next screen. This duration is only asked for when the “Automatically move to the next screen after a delay” option is chosen. If a video or a sound lasts longer than this delay, a message offers to adjust it.',
    },
    related: ['transition-screen', 'instruction-screen'],
  },
  {
    id: 'max-time',
    fr: {
      term: 'Temps maximum',
      definition: 'Avec l\'option « Limiter le temps passé sur chaque écran » : durée au-delà de laquelle GazePlay-Learning quitte un écran de stimuli, même si le participant n\'a pas validé le nombre de stimuli demandé.',
    },
    en: {
      term: 'Maximum time',
      definition: 'With the “Limit the time spent on each screen” option: the time after which GazePlay-Learning leaves a stimulus screen, even if the participant has not validated the required number of stimuli.',
    },
    related: ['stimuli-screen', 'validate'],
  },
  {
    id: 'random-position',
    fr: {
      term: 'Position aléatoire des stimuli',
      definition: 'Option d\'un écran de stimuli, réglée dans GazePlay-Eval : pendant la passation, les cases de la grille sont placées aléatoirement, afin que le participant ne puisse pas se fier à leur position. Toutes les cases sont mélangées, y compris les cases non affichées et les emplacements vides : les espaces qu\'ils laissent changent donc aussi de place.',
    },
    en: {
      term: 'Random stimulus position',
      definition: 'An option of a stimulus screen, set in GazePlay-Eval: during the session, the cells of the grid are placed randomly, so that the participant cannot rely on their position. All the cells are shuffled, including cells not displayed and empty slots: the gaps they leave therefore move too.',
    },
    related: ['stimuli-screen', 'grid', 'cell', 'empty-slot'],
  },
  {
    id: 'hide-after-selection',
    fr: {
      term: 'Cacher après sélection',
      definition: 'Option d\'un écran de stimuli : pendant la passation, une case sélectionnée par le participant disparaît une fois validée, ce qui empêche de la sélectionner à nouveau.',
    },
    en: {
      term: 'Hide after selection',
      definition: 'An option of a stimulus screen: during the session, a cell selected by the participant disappears once validated, which prevents selecting it again.',
    },
    related: ['validate'],
  },
  {
    id: 'screen-sound',
    fr: {
      term: 'Son de l\'écran',
      definition: 'Son diffusé dès l\'apparition d\'un écran de stimuli pendant la passation. Il se choisit avec l\'option « Jouer un son ? » dans GazePlay-Eval et il est indépendant des sons des cases. Il sert par exemple à énoncer la consigne de l\'écran.',
    },
    en: {
      term: 'Screen sound',
      definition: 'A sound played as soon as a stimulus screen appears during the session. It is chosen with the “Play a sound?” option in GazePlay-Eval and is independent of the sounds of the cells. It is used, for example, to state the instruction of the screen.',
    },
    related: ['instruction', 'media'],
  },
  {
    id: 'media',
    fr: {
      term: 'Média',
      definition: 'Fichier image, son ou vidéo ajouté à un écran dans GazePlay-Eval. Quand vous l\'ajoutez à une évaluation, il est copié dans le stockage du navigateur : vous pouvez donc déplacer ou supprimer le fichier d\'origine sur votre ordinateur sans conséquence sur l\'évaluation.',
    },
    en: {
      term: 'Media',
      definition: 'An image, sound or video file added to a screen in GazePlay-Eval. When you add it to an assessment, it is copied into the browser storage: you can therefore move or delete the original file on your computer without any effect on the assessment.',
    },
    related: ['unsupported-file', 'browser-storage'],
    guide: {page: 'options', section: 'media-storage'},
  },
  {
    id: 'unsupported-file',
    fr: {
      term: 'Fichier non lu par GazePlay-Learning',
      definition: 'Concerne les fichiers de médias (image, son ou vidéo) ajoutés dans GazePlay-Eval : format de fichier que GazePlay-Learning ne lit pas (par exemple une image SVG ou un son M4A). Un message indique alors que le fichier ne peut pas être ajouté ; les formats acceptés sont indiqués sous chaque bouton de choix de fichier. Si le fichier vient d\'une ancienne sauvegarde ou d\'une importation, il est conservé et signalé par un triangle jaune. L\'export du .zip demande alors une confirmation et rappelle que ces fichiers ne seront pas lus par GazePlay-Learning.',
    },
    en: {
      term: 'File not read by GazePlay-Learning',
      definition: 'Applies to the media files (image, sound or video) added in GazePlay-Eval: a file format that GazePlay-Learning does not read (for example an SVG image or an M4A sound). A message then says that the file cannot be added; the accepted formats are shown under each file selection button. If the file comes from an older save or an import, it is kept and marked with a yellow triangle. Exporting the .zip then asks for a confirmation and reminds you that these files will not be read by GazePlay-Learning.',
    },
    related: ['media', 'export'],
    guide: {page: 'depannage', section: 'export-blocked'},
  },
  {
    id: 'crop',
    fr: {
      term: 'Recadrer',
      definition: 'Dans l\'éditeur d\'un écran de stimuli : ne garder qu\'une partie de l\'image d\'une case, en déplaçant un cadre ou en saisissant sa largeur et sa hauteur en pixels.',
    },
    en: {
      term: 'Crop',
      definition: 'In the editor of a stimulus screen: keeping only part of the image of a cell, by moving a frame or by typing its width and height in pixels.',
    },
    related: ['cell', 'media'],
    guide: {page: 'creation', section: 'create-eval'},
  },

  // ─── Fichiers et sauvegardes ────────────────────────────────────────────
  {
    id: 'gpsave',
    fr: {
      term: '.gpSave',
      definition: 'Fichier de sauvegarde complète d\'une évaluation (écrans, médias et paramètres globaux). Il se télécharge à l\'étape 5 « Téléchargement et export » ou depuis Mes sauvegardes. Vous pouvez l\'importer à nouveau dans GazePlay-Eval pour poursuivre la création ou la modification de l\'évaluation, sur cet ordinateur ou sur un autre. À ne pas confondre avec le .zip, nécessaire à la passation dans GazePlay-Learning.',
    },
    en: {
      term: '.gpSave',
      definition: 'A complete save file of an assessment (screens, media and global settings). It is downloaded at step 5 “Download and export” or from My saves. You can import it again into GazePlay-Eval to continue creating or editing the assessment, on this computer or another one. Not to be confused with the .zip, needed for the session in GazePlay-Learning.',
    },
    related: ['zip', 'import'],
    guide: {page: 'imports', section: 'formats'},
  },
  {
    id: 'zip',
    fr: {
      term: '.zip',
      definition: 'Archive produite par « Exporter le .zip » à l\'étape 5 « Téléchargement et export ». Elle contient les écrans et les médias : c\'est le fichier à ouvrir dans GazePlay-Learning. Elle peut aussi être réimportée dans GazePlay-Eval, mais sans les paramètres globaux : pour cela, préférez le .gpSave.',
    },
    en: {
      term: '.zip',
      definition: 'The archive produced by “Export the .zip” at step 5 “Download and export”. It contains the screens and the media: it is the file to open in GazePlay-Learning. It can also be imported again into GazePlay-Eval, but without the global settings: for that, prefer the .gpSave.',
    },
    related: ['export', 'gpsave', 'gazeplay-learning'],
    guide: {page: 'imports', section: 'formats'},
  },
  {
    id: 'export',
    fr: {
      term: 'Exporter',
      definition: 'Production du fichier .zip lu par GazePlay-Learning, à l\'étape 5 « Téléchargement et export », nécessaire à la passation de l\'évaluation. À ne pas confondre avec « Télécharger le .gpSave », qui produit une sauvegarde destinée à GazePlay-Eval, pour modifier l\'évaluation plus tard.',
    },
    en: {
      term: 'Export',
      definition: 'Producing the .zip file read by GazePlay-Learning, at step 5 “Download and export”, needed for the session. Not to be confused with “Download the .gpSave”, which produces a save intended for GazePlay-Eval, to edit the assessment later.',
    },
    related: ['zip', 'gpsave'],
    guide: {page: 'imports', section: 'export'},
  },
  {
    id: 'import',
    fr: {
      term: 'Importer',
      definition: 'Ouverture d\'un fichier .gpSave ou .zip dans GazePlay-Eval, par le menu « Importer un fichier ». L\'option « Ouvrir » charge l\'évaluation pour la modifier, sans l\'enregistrer dans un emplacement ; l\'option « Ouvrir et sauvegarder » l\'enregistre en plus dans l\'un des trois emplacements de sauvegarde.',
    },
    en: {
      term: 'Import',
      definition: 'Opening a .gpSave or .zip file in GazePlay-Eval, through the “Import a file” menu. The “Open” option loads the assessment to edit it, without saving it in a slot; the “Open and save” option also saves it in one of the three save slots.',
    },
    related: ['gpsave', 'zip', 'slot'],
    guide: {page: 'imports', section: 'import'},
  },
  {
    id: 'slot',
    fr: {
      term: 'Emplacement',
      definition: 'Sur la page Mes sauvegardes : place de sauvegarde d\'une évaluation en cours de création ou de modification. Il existe trois emplacements par navigateur, pour trois évaluations différentes. Une évaluation enregistrée dans un emplacement, ou ouverte depuis celui-ci, y est liée : ses modifications suivantes y sont enregistrées automatiquement (mention « En cours »).',
    },
    en: {
      term: 'Slot',
      definition: 'On the My saves page: a place to save an assessment being created or edited. There are three slots per browser, for three different assessments. An assessment saved in a slot, or opened from it, is linked to it: its later changes are saved there automatically (“In progress” label).',
    },
    related: ['current-evaluation', 'auto-save', 'tab'],
    guide: {page: 'sauvegardes', section: 'my-saves'},
  },
  {
    id: 'auto-save',
    fr: {
      term: 'Sauvegarde automatique',
      definition: 'Enregistrement de l\'évaluation en cours sans action de votre part. Il a lieu à chaque changement d\'étape, en quittant une étape par le menu, ainsi qu\'à la fermeture de l\'onglet du navigateur. Il permet de reprendre le travail depuis l\'accueil.',
    },
    en: {
      term: 'Automatic save',
      definition: 'Saving the current assessment without any action on your part. It happens at each change of step, when you leave a step through the menu, and when the browser tab is closed. It lets you resume your work from the home page.',
    },
    related: ['current-evaluation', 'slot'],
    guide: {page: 'sauvegardes', section: 'auto-save'},
  },
  {
    id: 'browser-storage',
    fr: {
      term: 'Stockage du navigateur',
      definition: 'Espace dans lequel le navigateur conserve les données de GazePlay-Eval sur cet ordinateur : évaluations, médias et préférences. Rien n\'est envoyé sur un serveur. Effacer les données de navigation, changer de navigateur ou d\'ordinateur les rend inaccessibles : téléchargez un .gpSave pour en garder une copie.',
    },
    en: {
      term: 'Browser storage',
      definition: 'The space where the browser keeps GazePlay-Eval data on this computer: assessments, media and preferences. Nothing is sent to a server. Clearing browsing data or changing browser or computer makes them inaccessible: download a .gpSave to keep a copy.',
    },
    related: ['gpsave', 'media'],
    guide: {page: 'sauvegardes', section: 'storage'},
  },
  {
    id: 'tab',
    fr: {
      term: 'Onglet du navigateur',
      definition: 'Chaque page ouverte dans le navigateur (Chrome, Edge, Firefox…) s\'affiche dans un onglet, en haut de sa fenêtre. Si vous ouvrez GazePlay-Eval dans deux onglets, chacun a sa propre évaluation en cours : vous pouvez ainsi travailler sur deux évaluations à la fois. Un emplacement en cours de modification dans un onglet ne peut pas être remplacé depuis un autre, et un onglet dupliqué travaille sur une copie de l\'évaluation. Ces onglets n\'ont rien à voir avec ceux de GazePlay-Learning.',
    },
    en: {
      term: 'Browser tab',
      definition: 'Each page open in the browser (Chrome, Edge, Firefox…) is shown in a tab, at the top of its window. If you open GazePlay-Eval in two tabs, each has its own current assessment: you can thus work on two assessments at once. A slot being edited in one tab cannot be replaced from another, and a duplicated tab works on a copy of the assessment. These tabs have nothing to do with those of GazePlay-Learning.',
    },
    related: ['current-evaluation', 'slot'],
    guide: {page: 'depannage', section: 'several-tabs'},
  },

  // ─── Affichage ──────────────────────────────────────────────────────────
  {
    id: 'high-contrast',
    fr: {
      term: 'Contraste renforcé',
      definition: 'Option d\'affichage (page Options) qui utilise des couleurs plus franches et des bordures plus épaisses, pour mieux distinguer les éléments de l\'interface. Elle s\'applique à GazePlay-Eval seulement, pas à l\'affichage de l\'évaluation pendant la passation.',
    },
    en: {
      term: 'High contrast',
      definition: 'A display option (Options page) that uses stronger colours and thicker borders, to tell the elements of the interface apart more easily. It applies to GazePlay-Eval only, not to how the assessment looks during the session.',
    },
    related: ['colour-blind-mode'],
    guide: {page: 'options', section: 'appearance'},
  },
  {
    id: 'colour-blind-mode',
    fr: {
      term: 'Mode daltonisme',
      definition: 'Option d\'affichage (page Options) qui utilise des couleurs plus faciles à distinguer pour les états (réussite, erreur, avertissement) et les complète par des symboles, des motifs et des liens soulignés, pour ne pas dépendre de la couleur.',
    },
    en: {
      term: 'Colour-blind mode',
      definition: 'A display option (Options page) that uses colours that are easier to tell apart for states (success, error, warning) and adds symbols, patterns and underlined links, so as not to rely on colour.',
    },
    related: ['high-contrast'],
    guide: {page: 'options', section: 'appearance'},
  },
];
