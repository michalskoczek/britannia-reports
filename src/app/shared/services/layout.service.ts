import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { inject, Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** Must equal `$desktop` in `src/assets/styles/utils/_breakpoints.scss`. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly breakpoints: BreakpointObserver = inject(BreakpointObserver);

  public readonly isDesktop: Signal<boolean> = toSignal(
    this.breakpoints.observe(DESKTOP_QUERY).pipe(map((state: BreakpointState): boolean => state.matches)),
    { initialValue: this.breakpoints.isMatched(DESKTOP_QUERY) },
  );
}
