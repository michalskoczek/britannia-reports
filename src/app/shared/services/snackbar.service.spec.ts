import { TestBed } from '@angular/core/testing';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import { SnackbarMessage, SnackbarType } from '../components/snackbar/snackbar-message';
import { SnackbarComponent } from '../components/snackbar/snackbar.component';
import { SnackbarService } from './snackbar.service';

describe('SnackbarService', () => {
  let service: SnackbarService;
  let snackBar: jasmine.SpyObj<MatSnackBar>;

  const lastConfig = (): MatSnackBarConfig => snackBar.openFromComponent.calls.mostRecent().args[1]!;

  beforeEach(() => {
    snackBar = jasmine.createSpyObj<MatSnackBar>('MatSnackBar', ['openFromComponent']);
    TestBed.configureTestingModule({ providers: [{ provide: MatSnackBar, useValue: snackBar }] });
    service = TestBed.inject(SnackbarService);
  });

  const expected: { type: SnackbarType; duration: number; politeness: string }[] = [
    { type: 'success', duration: 5000, politeness: 'polite' },
    { type: 'info', duration: 5000, politeness: 'polite' },
    { type: 'warning', duration: 8000, politeness: 'polite' },
    { type: 'error', duration: 0, politeness: 'assertive' },
  ];

  expected.forEach(({ type, duration, politeness }) => {
    it(`shows a message of type ${type} for ${duration} ms, announced as ${politeness}`, () => {
      service.show({ type, title: 'title' });

      expect(lastConfig().duration).toBe(duration);
      expect(lastConfig().politeness).toBe(politeness as MatSnackBarConfig['politeness']);
    });
  });

  it('hands the message to the shared component', () => {
    const message: SnackbarMessage = { type: 'info', title: 'title', description: 'description' };

    service.show(message);

    expect(snackBar.openFromComponent.calls.mostRecent().args[0]).toBe(SnackbarComponent);
    expect(lastConfig().data).toBe(message);
  });
});
