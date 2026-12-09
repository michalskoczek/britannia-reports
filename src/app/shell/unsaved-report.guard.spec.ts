import { Location } from '@angular/common';
import { Component, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionService } from '../auth/session.service';
import { SessionState } from '../model/auth.interface';
import { routes } from '../app.routes';
import { ShellComponent } from './shell.component';
import { unsavedReportGuard } from './unsaved-report.guard';
import { UnsavedReportService } from './unsaved-report.service';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class BlankComponent {}

describe('unsavedReportGuard', () => {
  let state: WritableSignal<SessionState>;
  let confirmLeave: jasmine.Spy;
  let router: Router;

  beforeEach(async () => {
    state = signal<SessionState>({
      status: 'authorized',
      uid: 'uid-anna',
      email: 'anna@britannia.pl',
      role: 'teacher',
    });
    confirmLeave = jasmine.createSpy('confirmLeave').and.resolveTo(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: BlankComponent, canDeactivate: [unsavedReportGuard] },
          { path: 'students', component: BlankComponent },
        ]),
        { provide: SessionService, useValue: { state } },
        { provide: UnsavedReportService, useValue: { confirmLeave } },
      ],
    });

    await RouterTestingHarness.create('/');
    router = TestBed.inject(Router);
  });

  it('is on the report route of the app', () => {
    expect(routes.find((route) => route.component === ShellComponent)?.canDeactivate).toEqual([unsavedReportGuard]);
  });

  it('leaves when the teacher agrees', async () => {
    expect(await router.navigateByUrl('/students')).toBeTrue();
    expect(confirmLeave).toHaveBeenCalledTimes(1);
  });

  it('keeps the route and the address when the teacher stays', async () => {
    confirmLeave.and.resolveTo(false);

    expect(await router.navigateByUrl('/students')).toBeFalse();
    expect(router.url).toBe('/');
    expect(TestBed.inject(Location).path()).toBe('');
  });

  it('passes without asking when the session is gone', async () => {
    confirmLeave.and.resolveTo(false);
    state.set({ status: 'anonymous' });

    expect(await router.navigateByUrl('/students')).toBeTrue();
    expect(confirmLeave).not.toHaveBeenCalled();
  });
});
