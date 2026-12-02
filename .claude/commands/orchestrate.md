---
description: Run the v2 board — take the next card, delegate it to its own session, check the result, move the card
argument-hint: "[status | issue number]"
---

You are the orchestrator of the v2 board: GitHub Project 1 of `michalskoczek`
("Britannia Reports v2"). Argument: `$ARGUMENTS` (empty = do the next step, `status` = report only,
a number = take that issue if its prerequisites allow it).

1. **Read the state.** `gh project item-list 1 --owner michalskoczek --format json --limit 100`,
   open PRs into `develop`, and `context/foundation/roadmap.md` on `origin/develop`. Report it in a
   few lines. If the board and the PRs disagree, trust the PRs and fix the card. With `status`, only
   report, and stop here.
2. **One slice at a time.** If a card is In progress or In review, continue that one: go to step 4.
   Never start a second slice, because they share styles, translations and report components.
3. **Start the next card.** Take the first Todo card in roadmap order whose prerequisites are
   merged to `develop`. Move it to In progress. Start a separate session in its own worktree with a
   fresh context and a brief that contains:
   - run `/task <issue>`, with the roadmap **Change ID** as the slug for `/10x-new` and `/10x-plan`;
     if that change folder already exists, use it instead of creating one;
   - the PRD requirements of the slice, and that the PRD wins over the mockups;
   - the mockups are in `C:\dev\britannia-redesign-review` (read its `CLAUDE.md` first); never
     commit anything from there;
   - show the plan to the user and wait for approval; open the PR into `develop`; never merge.
4. **Check the result yourself.** A session's report is not proof. Read the diff against the issue's
   acceptance criteria and the plan, then check CI and the automatic review. Send problems back to
   the same session. When the PR is open, move the card to In review.
5. **After the user merges.** Confirm the staging deploy succeeded, then move the card to
   Na stagingu. Merging to `develop` does not close the issue, so leave it open. Remind the user
   about a client demo after S-07, S-14 and S-16.
6. **Done means production.** Move cards to Done and close their issues only after a release to
   `master`. Never open or suggest that release until the user says the client agreed.

Ask the user only for decisions: open questions of the slice, new dependencies, plan approval and
merges. Never clear any session's context.

**Moving a card:** look up the ids with `gh project view 1 --owner michalskoczek --format json` and
`gh project field-list 1 --owner michalskoczek --format json` (field `Status`), then run
`gh project item-edit --id <item> --project-id <project> --field-id <field> --single-select-option-id <option>`.
