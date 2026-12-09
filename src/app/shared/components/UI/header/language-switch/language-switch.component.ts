import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Language, LanguageService } from '../../../../services/language.service';
import { SegmentComponent, SegmentSize } from '../../../form/segment/segment.component';
import { SelectOptions } from '../../../form/select/select-options';

/** PL/EN, shown in the bar or in the account sheet. */
@Component({
  selector: 'app-language-switch',
  imports: [FormsModule, SegmentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-segment
      [options]="options"
      [ariaLabel]="'header.language'"
      [size]="size()"
      [ngModel]="language.current()"
      (ngModelChange)="language.use($event)"
    />
  `,
})
export class LanguageSwitchComponent {
  public readonly size = input<SegmentSize>('compact');

  protected readonly language: LanguageService = inject(LanguageService);

  protected readonly options: SelectOptions<Language>[] = [
    { label: 'header.languagePl', value: 'pl' },
    { label: 'header.languageEn', value: 'en' },
  ];
}
