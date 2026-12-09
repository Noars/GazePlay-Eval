import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { GuideComponent } from './guide.component';

describe('GuideComponent', () => {
  let component: GuideComponent;
  let fixture: ComponentFixture<GuideComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GuideComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(GuideComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should scroll to the bottom of the page', () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    component.scrollToBottom();

    expect(scrollToSpy).toHaveBeenCalled();

    const args = scrollToSpy.mock.lastCall![0];

    expect(args).toStrictEqual({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth'
    });
  });

  it('should call scrollToBottom when clicking the button', () => {
    const scrollToBottomSpy = vi.spyOn(component, 'scrollToBottom').mockImplementation(() => undefined);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.scroll-bottom-button');

    button.click();

    expect(scrollToBottomSpy).toHaveBeenCalled();
  });

  it('pas de « Retour au lexique » sans venue depuis le lexique', () => {
    expect(fixture.nativeElement.querySelector('.glossary-return')).toBeNull();
  });

  async function openFrom(term: string): Promise<HTMLElement> {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [GuideComponent],
      providers: [{provide: ActivatedRoute, useValue: {queryParamMap: of(convertToParamMap({lexique: term}))}}],
    }).compileComponents();
    const guide = TestBed.createComponent(GuideComponent);
    guide.detectChanges();
    return guide.nativeElement as HTMLElement;
  }

  it('venue depuis un terme du lexique → lien « Retour au lexique » vers ce terme', async () => {
    const link = (await openFrom('cell')).querySelector('.glossary-return') as HTMLAnchorElement;

    expect(link.getAttribute('href')).toBe('#/lexique#term-cell');
    expect(link.textContent).toContain('Retour au lexique');
    expect(link.textContent).toContain('Case');
  });

  it('terme inconnu → pas de lien de retour', async () => {
    expect((await openFrom('inconnu')).querySelector('.glossary-return')).toBeNull();
  });

  it('« Retour au lexique » reste affiché en passant à une autre page du guide (sans paramètre)', async () => {
    const params = new BehaviorSubject(convertToParamMap({lexique: 'cell'}));
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [GuideComponent],
      providers: [{provide: ActivatedRoute, useValue: {queryParamMap: params}}],
    }).compileComponents();
    const guide = TestBed.createComponent(GuideComponent);
    guide.detectChanges();

    params.next(convertToParamMap({}));
    guide.detectChanges();

    const link = guide.nativeElement.querySelector('.glossary-return') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('#/lexique#term-cell');
  });

  it('les boutons flottants restent dans le guide (collants, pas fixes) pour ne pas couvrir le pied de page', async () => {
    const host = await openFrom('cell');
    document.body.appendChild(host);
    try {
      const bar = host.querySelector('.guide-floating-actions') as HTMLElement;
      expect(bar.contains(host.querySelector('.scroll-bottom-button'))).toBe(true);
      expect(bar.contains(host.querySelector('.glossary-return'))).toBe(true);
      expect(getComputedStyle(bar).position).toBe('sticky');
      expect(getComputedStyle(host.querySelector('.glossary-return')!).position).not.toBe('fixed');
      expect(getComputedStyle(host.querySelector('.scroll-bottom-button')!).position).not.toBe('fixed');
    } finally {
      host.remove();
    }
  });
});
