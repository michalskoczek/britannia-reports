import { Routes } from '@angular/router';
import { authGuard, signInGuard } from './auth/auth.guard';
import { SignInComponent } from './auth/sign-in/sign-in.component';
import { ShellComponent } from './shell/shell.component';
import { unsavedReportGuard } from './shell/unsaved-report.guard';
import { StudentRosterComponent } from './students/student-roster/student-roster.component';
import { TemplateListComponent } from './templates/template-list/template-list.component';

/**
 * The whole routing surface: a sign-in address, the report shell, the student
 * roster, and the saved templates.
 *
 * Routing still stops short of the report types. Inside the shell they are
 * composed by `TabData.tabs` through `NgComponentOutlet` — a route per report
 * type would rewrite that registry for no gain. `/students` and `/templates`
 * are no exception to that: neither is a report or a tab, so each gets the router's
 * answer to "which surface am I on" rather than the registry's answer to "which
 * report am I looking at".
 *
 * The consequence is deliberate and recorded: leaving the shell destroys it, so
 * navigating to another section resets the active tab and drops the report form.
 * `unsavedReportGuard` asks first when the teacher has typed something. The same
 * guard sits on `/templates`, where the template editor registers its form.
 *
 * No lazy loading: the app is a single bundle and chunk boundaries here buy
 * nothing.
 */
export const routes: Routes = [
  { path: 'sign-in', component: SignInComponent, canActivate: [signInGuard] },
  {
    path: '',
    pathMatch: 'full',
    component: ShellComponent,
    canActivate: [authGuard],
    canDeactivate: [unsavedReportGuard],
  },
  { path: 'students', component: StudentRosterComponent, canActivate: [authGuard] },
  {
    path: 'templates',
    component: TemplateListComponent,
    canActivate: [authGuard],
    canDeactivate: [unsavedReportGuard],
  },
  // Must stay last: the wildcard swallows every route declared after it.
  { path: '**', redirectTo: '' },
];
