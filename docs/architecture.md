# Architecture

A map of how Britannia Reports fits together, for a reader who has not opened the code yet. The
details and the reasons behind each rule live in `src/CLAUDE.md`; this file only shows the shape.
GitHub renders the diagrams below.

**Keep it current.** A change that adds, removes or moves one of the boxes below (a route, a
feature folder, a gateway, a Firestore collection, a Firebase service, an environment or a
workflow) updates this file in the same PR. `/task` and the `pr-reviewer` agent check it.

## 1. Environments and delivery

Every change goes through a PR into `develop`, which deploys to staging. Production is released
only from `master`, and only when the client agrees.

```mermaid
flowchart LR
  dev["Laptop<br/>npm start + emulators<br/>(Auth, Firestore)"]
  pr["Pull request<br/>into develop"]
  ci["CI<br/>lint, types, builds,<br/>unit, rules, e2e"]
  review["Claude review<br/>(automatic)"]
  develop["develop"]
  master["master"]
  staging[("britannia-reports-staging<br/>Hosting + Firestore + Auth")]
  prod[("britannia-reports<br/>Hosting + Firestore + Auth")]

  dev -->|branch + push| pr
  pr --> ci
  ci --> review
  review -->|owner merges| develop
  develop -->|Deploy staging:<br/>rules, then hosting| staging
  develop -.->|release PR,<br/>after client OK| master
  master -->|Deploy production:<br/>rules, then hosting| prod
```

- A push to `develop` that changes only `context/**` or `docs/**` does not deploy.
- Agent sessions cannot deploy production from any branch but `master`: the deploy guard hook
  covers the shell, and the Firebase plugin's write tools are denied in `.claude/settings.json`.

## 2. The app

One standalone Angular app with no NgModules. The router decides whether you are in the app; inside
the shell, a tab registry decides which report is shown.

```mermaid
flowchart TB
  subgraph app["AppComponent (header: sections, account menu, PL/EN)"]
    direction TB
    router{{"Router (app.routes.ts)"}}
    router -->|/sign-in| signin["SignInComponent<br/>auth/sign-in"]
    router -->|"'' (authGuard,<br/>unsavedReportGuard)"| shell
    router -->|/students| roster["StudentRosterComponent<br/>students/student-roster"]
    router -->|"/templates (authGuard,<br/>unsavedReportGuard)"| tlist["TemplateListComponent<br/>templates/template-list"]

    subgraph shell["ShellComponent: nav | report | preview"]
      direction LR
      nav["ReportNavComponent<br/>+ grade scale"]
      outlet["NgComponentOutlet<br/>TabData.tabs registry"]
      preview["PdfPreviewComponent<br/>(live PDF, PdfPreviewService)"]
    end

    outlet --> reports["semestr-report · year-report<br/>teddy-eddie-report · cambridge-report<br/>each builds its own pdfmake PDF"]
    reports --> picker["StudentPickerComponent"]
    reports --> tpanel["TemplatePanelComponent"]
    tlist --> editor["TemplateEditorComponent<br/>templates/template-editor"]
    tlist -.->|"Use in a new report<br/>(ReportTemplateHandoffService)"| tpanel
  end
```

- Leaving the shell drops the open report; `UnsavedReportService` asks first when it is dirty. The
  templates page registers its editor with the same service, so leaving an edited template asks too.
- Every report has a template panel (since S-14), listing only templates of its own kind. "Use in a
  new report" hands a template id and its kind to the shell in memory (`ReportTemplateHandoffService`);
  the shell opens the report of that kind and its template panel applies it once.
- PDFs are generated in the browser by each report component. Their output is guarded by
  `docs/pdf-fidelity-check.md`.
- The live PDF preview (S-17) belongs to the shell: a report registers a signal of its `pdfmake`
  definition with `PdfPreviewService` and clears it on destroy. From 1024 px the preview column renders
  each version in its own iframe, which loads under the page on screen and replaces it once the browser
  has drawn it, so an update does not flash (S-27); below 1024 px a "Podgląd PDF" icon in the
  report-type bar opens it in a new tab. A report that registers nothing gets neither. All four reports
  register (S-17 to S-20); Cambridge only as a single report, so an open CSV group has no preview. A
  registered definition must be plain data: the
  renderer passes pdfmake a `structuredClone` of it, which throws on functions such as a pdfmake `layout`
  callback. So a builder never hands pdfmake a shared or module-level array: pdfmake rewrites the nodes it
  renders in place, and the next definition built from that array no longer clones (S-20).
- Below 640 px "Generuj PDF" belongs to the shell as well (S-28): a report registers its download with
  `PdfDownloadService`, and the report-type bar shows it as a round button. From 640 px the button stays
  in the report.

## 3. Data access

Components never call the Firebase SDK. A service makes every decision; a gateway holds every SDK
call and makes none. New Firestore features copy this seam.

```mermaid
flowchart LR
  subgraph ui["Components"]
    guards["guards, sign-in, header"]
    rosterui["roster, picker"]
    tplui["template panel, template page, editor"]
  end

  subgraph services["Services (decisions)"]
    session["SessionService<br/>SessionState signal"]
    students["StudentsService"]
    templates["TemplatesService"]
  end

  subgraph gateways["Gateways (SDK calls only)"]
    authgw["auth.gateway"]
    allowgw["allowlist.gateway"]
    studgw["students.gateway"]
    tplgw["templates.gateway"]
  end

  subgraph firebase["Firebase (App Check on Firestore)"]
    auth[("Auth<br/>Google sign-in")]
    allowed[("allowedUsers/{email}")]
    studcol[("users/{uid}/students")]
    tplcol[("users/{uid}/reportTemplates")]
  end

  guards --> session
  rosterui --> students
  tplui --> templates
  session --> authgw --> auth
  session --> allowgw --> allowed
  students --> studgw --> studcol
  templates --> tplgw --> tplcol
```

- `firestore.rules` gives each teacher only their own `users/{uid}` data. Students and templates can
  be edited by their owner. A template update must keep `createdAt`, which keeps duplicate names
  impossible; a rename is one batch (new name key + delete old). A template's id is its normalized
  name, prefixed with `<kind>|` outside the semester report, so two kinds may share a name; a
  document without `kind` is a semester template.
- Locally, `useEmulators: true` points every gateway at the emulators, and App Check is skipped.
