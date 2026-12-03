import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { DESKTOP_QUERY, LayoutService } from './layout.service';

describe('LayoutService', () => {
  it('starts from the current match and follows later changes', () => {
    const changes = new Subject<BreakpointState>();
    const observer = {
      isMatched: jasmine.createSpy('isMatched').and.returnValue(true),
      observe: jasmine.createSpy('observe').and.returnValue(changes),
    };

    TestBed.configureTestingModule({ providers: [{ provide: BreakpointObserver, useValue: observer }] });

    const layout: LayoutService = TestBed.inject(LayoutService);

    expect(observer.observe).toHaveBeenCalledWith(DESKTOP_QUERY);
    expect(layout.isDesktop()).toBeTrue();

    changes.next({ matches: false, breakpoints: {} });

    expect(layout.isDesktop()).toBeFalse();
  });
});
