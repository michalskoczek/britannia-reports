import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { emailInitials } from '../../../../../helper/account/email-initials';
import { LanguageSwitchComponent } from '../language-switch/language-switch.component';

export interface AccountSheetData {
  email: string;
}

/**
 * The account menu below 1024 px. Closes with `true` when the teacher asks to
 * sign out; the header does the signing out, so both menus share one path.
 */
@Component({
  selector: 'app-account-sheet',
  imports: [MatIcon, TranslatePipe, LanguageSwitchComponent],
  templateUrl: './account-sheet.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-sheet.component.scss',
})
export class AccountSheetComponent {
  protected readonly email: string = inject<AccountSheetData>(MAT_BOTTOM_SHEET_DATA).email;
  protected readonly initials: string = emailInitials(this.email);

  private readonly sheetRef: MatBottomSheetRef<AccountSheetComponent, boolean> =
    inject<MatBottomSheetRef<AccountSheetComponent, boolean>>(MatBottomSheetRef);

  protected signOut(): void {
    this.sheetRef.dismiss(true);
  }
}
