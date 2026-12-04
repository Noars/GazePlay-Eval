import { TestBed } from '@angular/core/testing';
import { LoadService } from './load.service';
import { SAVE_SLOT_LIST } from '../../shared/dataBaseConfig';
import { saveModelDefault } from '../../shared/saveModel';

describe('LoadService', () => {
  let service: LoadService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LoadService);
    localStorage.clear();
  });

  it('devrait être créé', () => {
    expect(service).toBeTruthy();
  });

  describe('getSlot', () => {
    it('retourne null si slot vide', () => {
      expect(service.getSlot(1)).toBeNull();
    });

    it('retourne les données si slot rempli', () => {
      localStorage.setItem(SAVE_SLOT_LIST[1], JSON.stringify(saveModelDefault));
      const result = service.getSlot(1);
      expect(result).toStrictEqual(saveModelDefault);
    });

    it('retourne null si JSON invalide', () => {
      localStorage.setItem(SAVE_SLOT_LIST[1], 'invalid json');
      const result = service.getSlot(1);
      expect(result).toBeNull();
    });

    it('lit la bonne clé selon l\'index — getSlot(2) ne lit pas getSlot(1)', () => {
      localStorage.setItem(SAVE_SLOT_LIST[1], JSON.stringify({ ...saveModelDefault, nomEval: 'Slot1' }));
      localStorage.setItem(SAVE_SLOT_LIST[2], JSON.stringify({ ...saveModelDefault, nomEval: 'Slot2' }));
      expect(service.getSlot(1)?.nomEval).toBe('Slot1');
      expect(service.getSlot(2)?.nomEval).toBe('Slot2');
    });

    it('sauvegarde antérieure à « visible » → cases mises au format actuel, stockage inchangé', () => {
      const legacy = {
        ...saveModelDefault,
        listScreens: [{name: 'Grille', type: 'stimuli', values: [1, 3, false, 10, 1, 'Tout', 1, false, false, false, '', {}, {
          0: {imageName: 'chat.png', soundName: '', goodAnswer: true, hidden: false},
          1: {imageName: '', soundName: '', goodAnswer: true, hidden: false},
          2: {imageName: '', soundName: '', goodAnswer: false, hidden: true},
        }, '']}],
      };
      const raw = JSON.stringify(legacy);
      localStorage.setItem(SAVE_SLOT_LIST[1], raw);

      const cells = service.getSlot(1)!.listScreens[0].values[12];

      expect(cells[0]).toStrictEqual({imageName: 'chat.png', soundName: '', goodAnswer: true, visible: true});
      // Réponse conservée (exportée « mauvaise » dans le .zip tant que la case est masquée).
      expect(cells[1]).toStrictEqual({imageName: '', soundName: '', goodAnswer: true, visible: false});
      expect(cells[2]).toStrictEqual({imageName: '', soundName: '', goodAnswer: false, visible: false});
      expect(localStorage.getItem(SAVE_SLOT_LIST[1])).toBe(raw);
    });
  });
});
