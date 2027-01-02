import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { ELEMENT_DATA } from '../table-elements';
import { GradeScaleComponent } from './grade-scale.component';

describe('GradeScaleComponent', () => {
  let close: jasmine.Spy;

  const render = (inline: boolean, inDialog: boolean): HTMLElement => {
    TestBed.configureTestingModule({
      imports: [GradeScaleComponent],
      providers: [...translateTestingProviders, ...(inDialog ? [{ provide: MatDialogRef, useValue: { close } }] : [])],
    });

    const fixture: ComponentFixture<GradeScaleComponent> = TestBed.createComponent(GradeScaleComponent);
    fixture.componentRef.setInput('inline', inline);
    fixture.detectChanges();

    return fixture.nativeElement;
  };

  beforeEach(() => {
    close = jasmine.createSpy('close');
  });

  it('lists every row of the scale and the note', () => {
    const element: HTMLElement = render(true, false);
    const rows: string[] = Array.from(element.querySelectorAll('tbody tr')).map((row: Element) =>
      Array.from(row.querySelectorAll('td'))
        .map((cell: Element) => cell.textContent!.trim())
        .join(' '),
    );

    expect(rows).toEqual(ELEMENT_DATA.map(({ percent, mark }) => `${percent} ${mark}`));
    expect(element.querySelector('.note')!.textContent).toContain('* Ocena celująca');
  });

  it('lists the percentages from the highest to the lowest', () => {
    const lowerBounds: number[] = ELEMENT_DATA.map(({ percent }) => parseInt(percent, 10));

    expect(lowerBounds).toEqual([...lowerBounds].sort((a: number, b: number) => b - a));
  });

  it('closes the dialog it was opened in', () => {
    const element: HTMLElement = render(false, true);

    expect(element.querySelector('#grade-scale-title')).not.toBeNull();

    element.querySelector<HTMLButtonElement>('.close')!.click();

    expect(close).toHaveBeenCalled();
  });

  it('has no close button and no dialog title id inline', () => {
    const element: HTMLElement = render(true, false);

    expect(element.querySelector('.close')).toBeNull();
    expect(element.querySelector('#grade-scale-title')).toBeNull();
  });
});
