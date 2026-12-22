import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { inject, Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** Must equal `$desktop` in `src/assets/styles/utils/_breakpoints.scss`. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

/** Must equal `$tablet` in `src/assets/styles/utils/_breakpoints.scss`. Below it is a phone. */
export const TABLET_QUERY = '(min-width: 640px)';

/** From here the report side panel starts expanded; below it, collapsed to icons. No SCSS twin: only the start state depends on it. */
export const WIDE_QUERY = '(min-width: 1500px)';

@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly breakpoints: BreakpointObserver = inject(BreakpointObserver);

  public readonly isDesktop: Signal<boolean> = toSignal(
    this.breakpoints.observe(DESKTOP_QUERY).pipe(map((state: BreakpointState): boolean => state.matches)),
    { initialValue: this.breakpoints.isMatched(DESKTOP_QUERY) },
  );

  /** True exactly where `breakpoint-max-tablet` applies: it is `TABLET_QUERY` negated, not a query of its own. */
  public readonly isPhone: Signal<boolean> = toSignal(
    this.breakpoints.observe(TABLET_QUERY).pipe(map((state: BreakpointState): boolean => !state.matches)),
    { initialValue: !this.breakpoints.isMatched(TABLET_QUERY) },
  );
}
