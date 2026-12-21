import { Component, computed, inject, Signal, ChangeDetectionStrategy } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../../../auth/session.service';
import { emailInitials } from '../../../../helper/account/email-initials';
import { UnsavedReportService } from '../../../../shell/unsaved-report.service';
import { LayoutService } from '../../../services/layout.service';
import { AccountSheetComponent, AccountSheetData } from './account-sheet/account-sheet.component';
import { LanguageSwitchComponent } from './language-switch/language-switch.component';

interface Section {
  path: string;
  icon: string;
  label: string;
}

/**
 * The top bar on every page. Since S-21 its host is sticky on a page-coloured strip, so the bar stays
 * while the page scrolls; sticky content below it uses `$header-pinned-offset*` from `_spacing.scss`.
 */
@Component({
  selector: 'app-header',
  imports: [
    NgOptimizedImage,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    LanguageSwitchComponent,
  ],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly session: SessionService = inject(SessionService);
  private readonly router: Router = inject(Router);
  private readonly unsavedReport: UnsavedReportService = inject(UnsavedReportService);
  private readonly bottomSheet: MatBottomSheet = inject(MatBottomSheet);
  private readonly translate: TranslateService = inject(TranslateService);

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  protected readonly title: string = 'Britannia Reports';

  protected readonly sections: readonly Section[] = [
    { path: '/', icon: 'description', label: 'header.reports' },
    { path: '/students', icon: 'group', label: 'header.students' },
    { path: '/templates', icon: 'bookmark', label: 'header.templates' },
  ];

  /**
   * The signed-in address, or `null` on every other state — so the sign-in
   * screen keeps only the language switch.
   *
   * Showing the address is not decoration: two Google accounts in one browser
   * is the ordinary case, and from S-02 onward this is what tells a teacher
   * whose students and templates are on screen.
   */
  protected readonly email: Signal<string | null> = computed(() => {
    const state = this.session.state();

    return state.status === 'authorized' ? state.email : null;
  });

  protected readonly initials: Signal<string> = computed(() => emailInitials(this.email() ?? ''));

  protected async openAccountSheet(email: string): Promise<void> {
    const sheetRef = this.bottomSheet.open<AccountSheetComponent, AccountSheetData, boolean>(AccountSheetComponent, {
      data: { email },
      // Not the first radio: that can be the language that is not selected.
      autoFocus: 'dialog',
      ariaLabel: this.translate.instant('header.account', { email }),
    });

    if ((await firstValueFrom(sheetRef.afterDismissed())) === true) {
      await this.signOut();
    }
  }

  /**
   * The shell is already activated, so dropping the session does not by itself
   * move the user off it — the navigation has to be explicit, exactly as it
   * does after signing in.
   */
  protected async signOut(): Promise<void> {
    // Before the session goes, not after: without a session there is nothing to stay on.
    if (!(await this.unsavedReport.confirmLeave())) {
      return;
    }

    // Navigate whatever happens. By the time this rejects the local session is
    // already gone or unreadable, so leaving the user parked inside the shell
    // is the worse outcome — `authGuard` re-checks on the way back in.
    // Released only once the session is really gone: if it is still here, the
    // guard brings the teacher back to a report that still counts as unsaved.
    try {
      await this.session.signOut();
      this.unsavedReport.release();
    } catch (error: unknown) {
      console.error('Sign-out did not complete cleanly', error);
    }

    await this.router.navigate(['/sign-in']);
  }
}
