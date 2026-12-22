import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { DESKTOP_QUERY, LayoutService, TABLET_QUERY } from './layout.service';

describe('LayoutService', () => {
  let changes: Record<string, Subject<BreakpointState>>;

  const create = (...matching: string[]): LayoutService => {
    changes = { [DESKTOP_QUERY]: new Subject(), [TABLET_QUERY]: new Subject() };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: BreakpointObserver,
          useValue: {
            isMatched: (query: string) => matching.includes(query),
            observe: (query: string) => changes[query],
          },
        },
      ],
    });

    return TestBed.inject(LayoutService);
  };

  it('starts from the current match and follows later changes', () => {
    const layout: LayoutService = create(DESKTOP_QUERY, TABLET_QUERY);

    expect(layout.isDesktop()).toBeTrue();

    changes[DESKTOP_QUERY].next({ matches: false, breakpoints: {} });

    expect(layout.isDesktop()).toBeFalse();
  });

  it('is a phone exactly while the tablet query does not match', () => {
    const layout: LayoutService = create();

    expect(layout.isPhone()).toBeTrue();

    changes[TABLET_QUERY].next({ matches: true, breakpoints: {} });

    expect(layout.isPhone()).toBeFalse();
    expect(layout.isDesktop()).toBeFalse();
  });
});
