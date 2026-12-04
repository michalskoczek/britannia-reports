Project conventions live in `src/CLAUDE.md`. Claude Code loads it automatically when working under `src/`. See also `@AGENTS.md` (if present) for tools that follow that filename.

## Owner's standing answers in the 10x flow

These replace questions the 10x skills would otherwise ask. They win over the skill text.

- **Commit messages:** never ask me to approve or edit one. Use the Conventional Commits message
  you propose ("Approve as proposed" in `/10x-implement`, including the epilogue commit).
- **Manual verification stays:** the manual check gate of `/10x-implement` still stops and waits
  for me, as before.
- **Implementation review:** never ask whether to run `/10x-impl-review`. Between phases, do not
  offer a phase review. After the last phase, the full review runs without a question: under
  `/task` at its step 7, right after the clear point; outside `/task`, at once.
- **Archive:** never ask whether to archive. After I merge a change's PR, run `/10x-archive` at
  once, on its own branch and PR (`/task` step 9). If its gate shows warnings, continue and list
  them in the PR body. Only its hard block (uncommitted files in the change folder) stops it.
- **Language:** every question or decision you put to me in the chat, including `AskUserQuestion`
  questions and options, is in Polish. Files, code and commits stay in English.

<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 3, Lesson 4 (E2E Tests)

**For E2E tests, use the `/10x-e2e` skill.** It is the single source of truth
for the workflow — risk → seed test + rules → generate → review against the five
anti-patterns → re-prompt → verify. The skill's `references/` carry the full
rules, anti-patterns, seed pattern, and prompt-template.

A few hard rules that hold even before you invoke the skill:

- **Locators:** `getByRole` / `getByLabel` / `getByText` first; `getByTestId`
  only when accessibility attributes are ambiguous. Never CSS selectors, XPath,
  or DOM structure.
- **Never `page.waitForTimeout()`.** Wait for state: `toBeVisible()`,
  `waitForURL()`, `waitForResponse()`.
- **Test independence + cleanup.** Each test runs standalone — its own setup,
  action, assertion, and cleanup; unique ids (timestamp suffix) so parallel runs
  and re-runs don't collide.

Two boundaries to keep straight:

- **DOM (snapshot) is the default.** Vision (`--caps=vision`) is a supplement for
  visual-only risks (layout, z-index, animation); for pixel regression prefer
  deterministic tools (`toMatchSnapshot`, Argos, Lost Pixel). VLM model
  selection/cost is a debugging topic (Lesson 5), not testing.
- **Healer helps on selectors, harms on logic.** A changed selector → healer
  re-finds it (route through PR review). A changed business behavior → healer
  masks the bug; that failing-test-to-fix case is Lesson 5.

<!-- END @przeprogramowani/10x-cli -->
