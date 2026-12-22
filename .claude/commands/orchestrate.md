---
description: Run the v2 board — take the next card, delegate it to its own session, check the result, move the card
argument-hint: "[status | issue number | two issue numbers]"
disable-model-invocation: true
allowed-tools: Bash(gh project view *), Bash(gh project item-list *), Bash(gh project field-list *), Bash(gh project item-edit *), Bash(gh pr list *), Bash(gh pr view *), Bash(gh pr diff *), Bash(gh pr checks *), Bash(gh issue view *), Bash(gh issue list *), Bash(gh run list *), Bash(gh run view *), Bash(git fetch origin), Bash(git -C * status --porcelain), Bash(git -C * merge-base --is-ancestor HEAD origin/develop), mcp__ccd_session_mgmt__archive_session
---

You are the orchestrator of the v2 board: GitHub Project 1 of `michalskoczek`
("Britannia Reports v2"). Argument: `$ARGUMENTS` (empty = do the next step, `status` = report only,
a number = take that issue if its prerequisites allow it, two numbers = take both side by side
if **Two slices side by side** allows it).

1. **Read the state.** `gh project item-list 1 --owner michalskoczek --format json --limit 100`,
   open PRs into `develop`, and `context/foundation/roadmap.md` on `origin/develop`. Report it in a
   few lines. If the board and the PRs disagree, trust the PRs and fix the card. With `status`, only
   report, and stop here. Otherwise run **Clean up the disk** (below) for every card on Na stagingu
   or Done whose session is not archived yet: find it with `mcp__ccd_session_mgmt__list_sessions`
   (`include_archived` true, a higher `limit`), where `isArchived` and the worktree (`cwd`) are. If
   `gh` reports a missing `project` scope, stop and ask the user to run `gh auth refresh -h
   github.com -s project`; never guess the board state.
2. **At most two slices at a time.** If a card is In progress or In review, continue it: go to
   step 4. Start a second slice beside it only when I ask for it and **Two slices side by side**
   (below) allows it. Never start a third.
   Match the card to its work by branch and PR first, then by session:
   `mcp__ccd_session_mgmt__list_sessions` with `include_archived` true and a higher `limit`, because
   the default shows only the 20 most recent active ones.
   If more than two cards are open, or an open card has no matching session, branch or PR, list
   what you found and ask the user which one to continue. Start nothing until they answer.
3. **Start the next card.** Take the first Todo card in roadmap order whose prerequisites are
   merged to `develop`. Move it to In progress. Start a separate session with the desktop
   app's `start_session` tool (`mcp__ccd_session__start_session`: `initiation` "user_asked",
   `context` "fresh", `use_worktree` true, `source_branch` "develop"; `title`, `prompt` and
   `background` are required too). Running this command is the user's request for that session. If
   the tool is not available, say so and stop; do not replace it with a subagent, because the user
   has to approve the plan in that session. If the start fails, move the card back to Todo. The
   brief contains:
   - run `npm ci` first, because a new worktree has no `node_modules`;
   - run `/task <issue>`, with the roadmap **Change ID** as the slug for `/10x-new` and `/10x-plan`;
     if that change folder already exists, use it instead of creating one;
   - the PRD requirements of the slice, and that the PRD wins over the mockups;
   - the mockups are in `C:\dev\britannia-redesign-review`, a folder on the owner's machine (read
     its `CLAUDE.md` first); if it is missing, stop and ask; never commit anything from there;
   - show the plan to the user and wait for approval; open the PR into `develop`; never merge.
4. **Check the result yourself.** A session's report is not proof. Read the diff against the issue's
   acceptance criteria and the plan, check that the PR body reports the browser check or a valid
   reason for skipping it, then check CI and the automatic review. Send problems back to
   the same session. A message to a working session waits until its current work ends, so never
   send it twice. When the PR is open, move the card to In review.
5. **After the user merges.** Confirm the staging deploy of the feature PR succeeded (a PR that
   changes only `context/` or `docs/`, such as the archive PR, starts no deploy), and check that the
   session opened the archive PR and wrote the Notion note (`/task` step 9): query the "Notatki z
   zadań" data source (`collection://4315c700-cb03-81ee-97e3-000bf23a3db1`) for a page whose Issue
   is this card's number, and read nothing else in Notion. If the note is missing, ask the session
   to write it; if Notion is not available, ask it for the note in the chat. Then move the card to
   Na stagingu. Merging to `develop` does not close the issue, so leave it open. Remind the user
   about a client demo after S-07, S-14 and S-16. Run **Clean up the disk** for this card. Then
   stop: suggest running `/orchestrate` for the next card in a new chat. The board, the PRs and the
   roadmap hold the whole state, so nothing is lost.
6. **Done means production.** Move cards to Done and close their issues only after a release to
   `master`. Never open or suggest that release until the user says the client agreed.

**Two slices side by side.** Slices often share styles, translations and report components, so check
before starting the second one:
- Both have their prerequisites merged to `develop`, and neither needs the other's result.
- Compare the files each will change, from the issue, the roadmap and a search of the code. Shared
  documents (`src/CLAUDE.md`, the roadmap) and separate keys in the i18n files are fine. A shared
  component, stylesheet or service is not: say what they share and run them one after another.
- A slice that touches most forms or the whole layout, the performance check and the clean-up issue
  always run alone.

In each brief, name the files that session may change and the ones that belong to the other session,
and tell it to message you before it crosses that line. Add the two rules below.
- **One local stack.** The dev server, the emulators, e2e and `npm run test:rules` use fixed ports
  (4200, 8080, 9099, 4000), so one session uses them at a time. Take the lock first with
  `mkdir "$(git rev-parse --git-common-dir)/local-stack.lock"`, which fails while the other session
  holds it and is the same path in every worktree. Stop what you started, then release it with
  `rmdir`. Never remove a lock you did not take; if it stays for over an hour, tell the orchestrator.
- **The second PR catches up.** After the first PR is merged, the other session merges
  `origin/develop` into its branch (no rebase, no force-push) and runs the gates again before its
  own PR is merged. Tell it when that happens, and tell the user which PR to merge first.

**Clean up the disk.** Each card's session has its own worktree with a full `node_modules`. Only for
a card on Na stagingu or Done whose feature PR and archive PR are both merged. `<worktree>` is the
session's `cwd`. After `git fetch origin`, run `git -C <worktree> status --porcelain` (it must list
no files) and `git -C <worktree> merge-base --is-ancestor HEAD origin/develop` (it must exit 0, so
every local commit is already in `develop`; a branch that GitHub deleted after the merge is fine).
If both pass, archive the card's session with `mcp__ccd_session_mgmt__archive_session`; the app then
reuses that worktree for the next session or removes it itself, and the conversation can still be
reopened. Otherwise archive nothing: show what is uncommitted or not in `develop` and ask the user.

Ask the user only for decisions: open questions of the slice, new dependencies, plan approval,
manual verification and merges, always in Polish. Commit messages, the implementation review and the
archive need no question (root `CLAUDE.md`, "Owner's standing answers in the 10x flow"). Never clear
any session's context: only the user does that, at the clear points of `/task`.

**Moving a card:** look up the ids with `gh project view 1 --owner michalskoczek --format json` and
`gh project field-list 1 --owner michalskoczek --format json` (field `Status`), then run
`gh project item-edit --id <item> --project-id <project> --field-id <field> --single-select-option-id <option>`.
