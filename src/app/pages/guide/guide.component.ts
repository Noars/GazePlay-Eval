import {ActivatedRoute, RouterOutlet} from '@angular/router';
import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {map, of} from 'rxjs';
import {TranslatePipe} from '../../core/i18n/translate.pipe';
import {I18nService} from '../../core/i18n/i18n.service';
import {LEXIQUE_ENTRIES} from '../lexique/lexique-entries';

@Component({
  selector: 'app-guide',
  standalone: true,
  imports: [RouterOutlet, TranslatePipe],
  templateUrl: './guide.component.html',
  styleUrl: './guide.component.css',

})
export class GuideComponent {
  private readonly route = inject(ActivatedRoute, {optional: true});
  private readonly i18n = inject(I18nService);

  /** Terme du lexique d'où vient le lecteur (`?lexique=<id>`), s'il existe. */
  private readonly fromTerm = toSignal(
    this.route?.queryParamMap.pipe(map(params => params.get('lexique'))) ?? of(null),
    {initialValue: null},
  );

  /** Lien « Retour au lexique » vers le terme d'origine, ou `null` hors venue depuis le lexique. */
  readonly glossaryReturn = computed(() => {
    const entry = LEXIQUE_ENTRIES.find(e => e.id === this.fromTerm());
    if (!entry) return null;
    return {href: `#/lexique#term-${entry.id}`, term: entry[this.i18n.language() === 'en' ? 'en' : 'fr'].term};
  });

  scrollToBottom(): void {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth'
    });
  }
}
