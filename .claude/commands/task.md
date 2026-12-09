---
description: Take a GitHub issue end-to-end — branch from develop, run the 10x flow, open a PR that closes the issue
argument-hint: <issue number>
---

Work on GitHub issue #$ARGUMENTS of this repository.

**Resuming.** If a branch for this issue and its `context/changes/<slug>/` already exist, do not
start over: switch to the branch, read `change.md` and `plan.md`, and continue from the first step
that is not done. A `plan.md` without "Plan approved" in `change.md` still needs my approval.

**No routine questions.** Follow "Owner's standing answers in the 10x flow" in the root
`CLAUDE.md`: no commit-message approvals, no question about the review or the archive, and
every question to me in Polish. Manual verification still waits for me.

**Context.** Never clear the context yourself. At the points marked **Clear point**, save the state
to the change folder, give me the exact command to paste, and stop until I answer.

1. **Read the issue.** `gh issue view $ARGUMENTS --comments`. If it does not exist, is closed, or
   has no acceptance criteria, stop and say so instead of guessing scope.
2. **Branch from `develop`.** `git fetch origin`, then `git switch -c <type>/<issue>-<slug> origin/develop`,
   where `<type>` is `feat`, `fix`, `chore` or `docs` and `<slug>` is 2–4 kebab-case words from the
   title. Never work on `develop` or `master` directly — the ruleset rejects direct pushes.
3. **Open the change.** Run `/10x-new <slug>` with the issue's goal as intent, and put the issue
   URL and its acceptance criteria into the change's Notes.
4. **Plan, then implement.** Run `/10x-plan <slug>`; show me the plan and wait for my approval
   before `/10x-implement <slug>`. If the issue ticks the PDF or `firestore.rules` guardrail,
   the plan must include that check.
   - **Clear point, after I approve the plan:** write into the change's Notes "Plan approved
     <date>" and "After the last phase continue with `/task $ARGUMENTS` from step 5". Commit the
     change folder, then ask me to clear the context and paste `/10x-implement <slug> phase 1`.
   - **Clear point, between phases:** when `/10x-implement` asks how to proceed, recommend "Clear
     context first". Do not offer a phase review; the full review runs at step 7.
   - **Clear point, after the last phase:** ask me to clear the context and paste
     `/task $ARGUMENTS`, so the checks and the review do not run in the context that wrote the code.
5. **Verify locally** with the same gates CI runs: `npm run lint`, `npx tsc --noEmit`,
   `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`, plus `npm run test:rules`
   when rules changed. Report anything red as red.
6. **Check in the built-in browser.** Follow `docs/local-browser-check.md`: go through every
   acceptance criterion that is visible on screen, at three widths, in Polish and English, and read
   the console. Describe problems in words, without screenshots. Fix them, then repeat step 5 and
   this check. Skip this step only when nothing on screen can change (for example documents only),
   and say why. A dependency or framework upgrade does not qualify for skipping. If the browser pane
   is not available, say that the check was not done; never report it as passed.
7. **Review before the PR.** Without asking, run `/10x-impl-review <slug>` (implementation against
   the plan), then the `pr-reviewer` agent on the branch against `origin/develop`. Fix every
   **Blocking** finding and re-run the gates; list **Should fix** items you leave open in the PR
   body with a reason.
8. **Open the PR into `develop`.** If the change adds, removes or moves a box in
   `docs/architecture.md` (a route, a feature folder, a gateway, a Firestore collection, a Firebase
   service, an environment or a workflow), update that file first. Conventional Commits title;
   body with a short summary, how it was verified, the browser check result with everything that
   was not checked, the review outcome, and `Closes #$ARGUMENTS`. CI and the automatic `Claude
   review` workflow then run on the PR. Stop there: merging is mine.
9. **Archive after the merge.** When I say the PR is merged, do not ask: switch to
   `chore/$ARGUMENTS-archive-<slug>` from `origin/develop`, run `/10x-archive <slug>`, and open its
   PR into `develop` (Conventional Commits title, `Refs #$ARGUMENTS`, any archive warnings). Then
   write the task note in Notion, without asking: one page in the "Notatki z zadań" database (data
   source `collection://4315c700-cb03-81ee-97e3-000bf23a3db1`, under Praca / Britannia / Britannia
   Reports). Do not read or change other Notion pages. Write it in Polish, from the change folder,
   the review and the PR body, with these sections: Co zrobione, Decyzje, Weryfikacja, Błędy i znane
   problemy, Co można ulepszyć, Pomysły na przyszłość, Linki. Set the properties: Zadanie (`#<issue>
   <roadmap id>: <short title>`), Issue, Roadmapa, Typ, PR (the feature PR; the archive PR goes
   under Linki), Zakończone, and tick "Pomysły na przyszłość" or "Znane problemy" when those
   sections are not empty. Never put secrets, keys or student data in the note: write "uczeń"
   instead of any student or teacher name the PR body or the browser check quotes. "Without asking"
   means I am not asked; the Notion tools themselves stay behind my connector permissions, and
   `.claude/settings.json` denies the ones that delete or move pages. If Notion is not available,
   say so and give me the note in the chat instead. Stop there: merging is mine.
