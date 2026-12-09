import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlobalStimuliScreenComponent } from './global-stimuli-screen.component';
import { UpdateScreensService } from '../../services/updateScreens/update-screens.service';
import { defaultStimuliScreenModel, stimuliScreenModel } from '../../shared/screenModel';

describe('GlobalStimuliScreenComponent', () => {
  let component: GlobalStimuliScreenComponent;
  let fixture: ComponentFixture<GlobalStimuliScreenComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlobalStimuliScreenComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GlobalStimuliScreenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /** Coche « Oui » (1re option) ou « Non » (2e) du réglage dont le libellé est `label`. */
  async function choose(label: string, yes: boolean): Promise<void> {
    const setting = Array.from(fixture.nativeElement.querySelectorAll('app-choice-setting') as NodeListOf<HTMLElement>)
      .find(element => element.textContent?.includes(label))!;
    const radios = setting.querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>;
    radios[yes ? 0 : 1].click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('aléatoire = Oui et cacher = Non → un nouvel écran est bien en position aléatoire, sans cacher (régression)', async () => {
    component.globalStimuliScreenInfos = [1, 1, false, 10, 1, 1, false, false];
    fixture.detectChanges();
    await fixture.whenStable();

    await choose('Placer les stimuli aléatoirement', true);
    await choose('Cacher un stimulus une fois sélectionné', false);

    const screen = TestBed.inject(UpdateScreensService).updateStimuliScreen(
      structuredClone(defaultStimuliScreenModel) as stimuliScreenModel, 'Ecran 1', component.globalStimuliScreenInfos);
    expect(screen.values[7]).toBe(true);  // position aléatoire
    expect(screen.values[8]).toBe(false); // cacher après sélection
  });

  it('aléatoire = Non et cacher = Oui → écran sans position aléatoire, stimuli cachés', async () => {
    component.globalStimuliScreenInfos = [1, 1, false, 10, 1, 1, false, false];
    fixture.detectChanges();
    await fixture.whenStable();

    await choose('Placer les stimuli aléatoirement', false);
    await choose('Cacher un stimulus une fois sélectionné', true);

    const screen = TestBed.inject(UpdateScreensService).updateStimuliScreen(
      structuredClone(defaultStimuliScreenModel) as stimuliScreenModel, 'Ecran 1', component.globalStimuliScreenInfos);
    expect(screen.values[7]).toBe(false);
    expect(screen.values[8]).toBe(true);
  });
});
