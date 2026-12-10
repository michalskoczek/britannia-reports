import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { TemplateNameDialogComponent, TemplateNameDialogData } from './template-name-dialog.component';

describe('TemplateNameDialogComponent', () => {
  let fixture: ComponentFixture<TemplateNameDialogComponent>;
  let save: jasmine.Spy<(name: string) => Promise<string | null>>;
  let dialogRef: { close: jasmine.Spy; disableClose: boolean | undefined };
  let data: TemplateNameDialogData;

  const nameInput = (): HTMLInputElement => fixture.nativeElement.querySelector('.template-name-dialog-name input');
  const error = (): HTMLElement | null => fixture.nativeElement.querySelector('.template-name-dialog-error');

  const type = (value: string): void => {
    nameInput().value = value;
    nameInput().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const submit = async (): Promise<void> => {
    (fixture.nativeElement.querySelector('.template-name-dialog-save button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    save = jasmine.createSpy('save').and.resolveTo(null);
    dialogRef = { close: jasmine.createSpy('close'), disableClose: undefined };
    data = { save };

    await TestBed.configureTestingModule({
      imports: [TemplateNameDialogComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TemplateNameDialogComponent);
    fixture.detectChanges();
  });

  it('saves the typed name and closes with true', async () => {
    type('Klasa 5 semestr');
    await submit();

    expect(save).toHaveBeenCalledOnceWith('Klasa 5 semestr');
    expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
  });

  it('stays open and shows the reason when the name is refused', async () => {
    save.and.resolveTo('templates.errors.nameTaken');

    type('Klasa 5 semestr');
    await submit();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(error()!.textContent!.trim()).toBe('templates.errors.nameTaken');
  });

  it('cannot be closed with Escape or the backdrop while the save runs, and can again after a refusal', async () => {
    let answer!: (failureKey: string | null) => void;
    save.and.returnValue(new Promise<string | null>((resolve) => (answer = resolve)));

    type('Klasa 5 semestr');
    (fixture.nativeElement.querySelector('.template-name-dialog-save button') as HTMLButtonElement).click();

    expect(dialogRef.disableClose).toBeTrue();

    answer('templates.errors.nameTaken');
    await fixture.whenStable();

    expect(dialogRef.disableClose).toBeFalse();
  });

  it('clears the reason as soon as the name changes', async () => {
    save.and.resolveTo('templates.errors.nameRequired');
    await submit();

    expect(error()).not.toBeNull();

    type('K');

    expect(error()).toBeNull();
  });

  it('saves on Enter in the field, inside its own form', async () => {
    type('Klasa 6');
    nameInput().closest('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(save).toHaveBeenCalledOnceWith('Klasa 6');
  });

  it('starts empty under the "Save as template" title when given no name or title', () => {
    expect(nameInput().value).toBe('');
    expect(fixture.nativeElement.querySelector('.template-name-dialog-title').textContent.trim()).toBe(
      'templates.saveDialog.title',
    );
  });

  it('prefills the given name under the given title, and saves it unchanged', async () => {
    // The provider holds this same object, so the next dialog is opened with the extra data.
    fixture.destroy();
    data.initialName = 'Klasa 5 (kopia)';
    data.titleKey = 'templates.duplicateDialog.title';
    fixture = TestBed.createComponent(TemplateNameDialogComponent);
    fixture.detectChanges();

    expect(nameInput().value).toBe('Klasa 5 (kopia)');
    expect(fixture.nativeElement.querySelector('.template-name-dialog-title').textContent.trim()).toBe(
      'templates.duplicateDialog.title',
    );

    await submit();

    expect(save).toHaveBeenCalledOnceWith('Klasa 5 (kopia)');
  });

  it('closes with nothing on cancel', () => {
    (fixture.nativeElement.querySelector('.template-name-dialog-cancel button') as HTMLButtonElement).click();

    expect(dialogRef.close).toHaveBeenCalledOnceWith();
    expect(save).not.toHaveBeenCalled();
  });
});
