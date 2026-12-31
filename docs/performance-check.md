# Performance check

How the app behaves for one teacher with about 100 students and 100 templates, and for a Cambridge CSV
group of 30 and 100 students. Measured on staging on 2026-12-28 for issue
[#156](https://github.com/michalskoczek/britannia-reports/issues/156).

## Summary

- **On desktop every target is met**, most of them with a wide margin.
- **On a phone one target is not met**: search and class filter on the student roster. The slowest reaction
  was 232 ms, the limit is 200 ms ([#182](https://github.com/michalskoczek/britannia-reports/issues/182)).
  The owner accepted this result on 2026-12-31, so no fix is planned.
- **Group PDFs do not freeze the page**: 100 PDFs take about 5 s on desktop and 21 s on a phone, and the
  longest block on the phone is 477 ms.
- **The first visit on a phone is slow**, about 8 s. It has no target. The main file is 1.1 MB compressed.
- **A defect found on the way**: with long names the report page scrolls sideways on a phone
  ([#183](https://github.com/michalskoczek/britannia-reports/issues/183)).

## Verdicts

Times in milliseconds, 5 runs each. T1, T3, T4 and T5 are judged by the median, T2, T6 and T7 by the slowest run.

| #   | What                                                   | Limit                   | Desktop median / slowest | Phone median / slowest        | Verdict                                                                                                |
| --- | ------------------------------------------------------ | ----------------------- | ------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| T1  | Student roster after opening, app in the browser cache | under 2000              | 583 / 666                | 1530 / 1872                   | met                                                                                                    |
| T1  | Template list after opening, app in the browser cache  | under 2000              | 573 / 749                | 1488 / 1691                   | met                                                                                                    |
| T2  | Student roster: search and class filter                | up to 200               | 64 / 80                  | 184 / **232**                 | desktop met, **phone not met** ([#182](https://github.com/michalskoczek/britannia-reports/issues/182)) |
| T2  | Template list: search and type filter                  | up to 200               | 32 / 40                  | 136 / 144                     | met                                                                                                    |
| T3  | Saving a student                                       | under 1000              | 134 / 352                | 280 / 691                     | met                                                                                                    |
| T3  | Saving a template                                      | under 1000              | 97 / 107                 | 170 / 178                     | met                                                                                                    |
| T4  | Applying a semester template                           | under 1000              | 17 / 25                  | 92 / 143                      | met                                                                                                    |
| T5  | One PDF: year-end                                      | under 2000              | 130 / 181                | 476 / 667                     | met                                                                                                    |
| T5  | One PDF: Teddy Eddie                                   | under 2000              | 95 / 103                 | 375 / 412                     | met                                                                                                    |
| T5  | One PDF: Cambridge                                     | under 2000              | 61 / 69                  | 257 / 279                     | met                                                                                                    |
| T5  | One PDF: semester                                      | under 2000              | 60 / 61                  | 280 / 354                     | met                                                                                                    |
| T6  | Group of 30: longest block while the PDFs are made     | up to 1000, phone only  | 83 / 104                 | 202 / 449                     | met                                                                                                    |
| T6  | Group of 100: longest block while the PDFs are made    | up to 1000, phone only  | 89 / 100                 | 262 / 477                     | met                                                                                                    |
| T7  | Typing with the live PDF preview open                  | up to 200, desktop only | 40 / 168                 | no live preview below 1024 px | met                                                                                                    |

## Recorded without a verdict

| What                                                        | Desktop median / slowest | Phone median / slowest |
| ----------------------------------------------------------- | ------------------------ | ---------------------- |
| Group of 30: all PDFs                                       | 1467 / 1637              | 6322 / 6651            |
| Group of 100: all PDFs                                      | 4843 / 5023              | 21273 / 21870          |
| Student roster, first visit with an empty HTTP cache        | 971 / 1578               | 8270 / 9415            |
| Template list, first visit with an empty HTTP cache         | 905 / 947                | 8113 / 9924            |
| Student roster, LCP                                         | 416 / 480                | 1084 / 1548            |
| Template list, LCP                                          | 396 / 532                | 1084 / 1296            |
| Report page, LCP (a CSV group opens in it)                  | 460 / 548                | 1480 / 1832            |
| Group of 100: from the chosen file to the group on screen   | 108 / 119                | 347 / 454              |
| Group of 100: longest block while the download dialog opens | 120 / 137                | 610 / 717              |
| Group of 30: review, slowest interaction (INP)              | 40 / 56                  | 160 / 184              |
| Group of 100: review, slowest interaction (INP)             | 48 / 64                  | 152 / 200              |
| Typing without the live preview (INP)                       | –                        | 32 / 40                |
| "Podgląd PDF" button: click to the PDF in a new tab         | –                        | 380 / 686              |

INP for the roster is T2, and INP for the report with the preview is T7.

## Lighthouse

Lighthouse 13.9.1, median of 3 runs. TBT is the total blocking time.

**These are repeat visits, not first ones**: the app's files were already in the browser cache. A first visit on a
phone takes about 8 s, see the table above. Lighthouse also uses its own screens (mobile 412 × 823, desktop
1350 × 940) and calculates the effect of a slow network and processor instead of applying it, so its numbers are not
comparable with the ones measured by the spec.

| Page                                           | Performance | LCP   | TBT     | CLS   |
| ---------------------------------------------- | ----------- | ----- | ------- | ----- |
| Student roster, desktop                        | 96          | 0.8 s | 151 ms  | 0     |
| Student roster, mobile                         | 69          | 3.2 s | 1306 ms | 0.001 |
| Report with the PDF preview open, desktop      | 90          | 0.8 s | 245 ms  | 0.015 |
| Report with the PDF preview collapsed, desktop | 94          | 0.8 s | 182 ms  | 0.026 |
| Report, mobile (no live preview)               | 67          | 3.2 s | 1556 ms | 0.021 |

Lighthouse warned in most runs that the page did not finish loading. In every report with the warning the only
request left open was Firestore's `Listen` channel.

## Size of the first load

| File        | Raw         | Compressed (Brotli) |
| ----------- | ----------- | ------------------- |
| `main`      | 4,030,085 B | 1,109,449 B         |
| `styles`    | 336,111 B   | 31,095 B            |
| `scripts`   | 80,449 B    | 21,605 B            |
| `polyfills` | 35,876 B    | 11,647 B            |

## Firestore reads

Each page was loaded 10 times in its own quiet window. The account held 112 students and 111 templates.

| Page                           | Expected from the code, one load | The same, 10 loads |
| ------------------------------ | -------------------------------- | ------------------ |
| Student roster                 | about 114                        | about 1140         |
| Template list                  | about 113                        | about 1130         |
| Report page (loads both lists) | about 226                        | about 2260         |

Both columns are calculated, not measured. The expected count is every document of the loaded lists, one read of the
allowlist by the app and one by the security rules for each list. The owner compared it with the usage in the Firebase
console and confirmed that it agrees; the exact console figures were not written down.

Both lists are read in full and kept in memory until a reload, so reads grow with the number of students and
templates. The free plan has 50,000 reads a day, which is about 220 loads of the report page at this size.

## Setup

- **Data**: 100 fictional students and 100 templates, 25 of each kind, beside 2 students and 1 template already
  on the account. The measurement itself saved 20 more records, so the lists grew a little during the run.
- **App**: staging, build `main-EFTBNZ3G.js`, the same before and after the run.
- **Measurement code**: commit `1d3bab9`. T5 on the phone comes from a separate run a few minutes later, with the
  spec fixed in `531160c`: long names made the page wider than the screen (#183), so the clicks missed.
- **Browser**: Chrome 159.0.8154.113 on Windows 11.
- **Desktop**: 1440 × 900, no throttling.
- **Phone**: Chrome's emulation at 390 × 844 with touch, Slow 4G (150 ms, 1.6 Mbps down, 0.75 Mbps up) and a 4x
  slower processor.

## Limits of the method

- The phone is emulated on a fast computer. A real phone can be faster or slower.
- One computer, one network, one day, 5 runs. A result near its limit, such as #182, can fall on the other side
  next time.
- Event Timing reports nothing under 16 ms, and long tasks count from 50 ms.
- The names of the test records are longer than most real names.
- The LCP in "Recorded without a verdict" is read as soon as the list or the form is on screen. A larger element
  painted later would not count, so it can be too low.
- For T7 the spec checks that the preview rendered during the run, not that a key was pressed during a render. The
  pauses in the typing make that likely.
- Download times compare the clock of the page with the clock of the script. A difference of a few milliseconds is
  possible, small beside the 2 s limit.
- In the published run T2 did not check that the filters narrowed the lists. The spec checks it since `7c62155`, after
  the timed runs, so the numbers stay comparable. It would still not notice a filter that answers late, for example
  after a debounce.

## Repeating the run

Needs Google Cloud CLI, Chrome, and a staging account that is on the allowlist and has signed in to staging once.
Never run this against production; the scripts know only `emulator` and `staging`. One pass costs an estimated
15,000 to 20,000 reads, so do at most two a day. Commands are for Git Bash.

1. Run `gcloud auth login` with a Google account that has access to the `britannia-reports-staging` project.
2. Start a separate Chrome, sign in to staging in it, and leave the window open and uncovered:

   ```bash
   "/c/Program Files/Google/Chrome/Application/chrome.exe" --remote-debugging-port=9222 \
     --user-data-dir='C:\temp\perf-chrome' --no-first-run --no-default-browser-check \
     --disable-backgrounding-occluded-windows --disable-renderer-backgrounding \
     --disable-background-timer-throttling https://britannia-reports-staging.web.app/
   ```

3. Seed. Without `--confirm` it only shows what it would write. Never commit the address.

   ```bash
   PERF_ACCOUNT_EMAIL=<address> npm run perf:seed -- --target staging
   PERF_ACCOUNT_EMAIL=<address> npm run perf:seed -- --target staging --confirm
   ```

4. Measure, about 11 minutes. Do not use the computer meanwhile. The results go to `test/perf/.output/`. If a scenario
   failed, the table starts with `INCOMPLETE` and names it; run it again with `-- --project phone -g "T5"`.

   ```bash
   PERF_TARGET=staging npm run perf:measure
   ```

5. Run Lighthouse three times on `/students` and on `/`, with `--preset=desktop` and without it (mobile), one run after
   another, and take the median. For the desktop report page do it with the PDF preview collapsed and open. `--disable-storage-reset` keeps the sign-in.

   ```bash
   npx lighthouse@13.9.1 https://britannia-reports-staging.web.app/students --port=9222 \
     --disable-storage-reset --preset=desktop --output=html --output-path=test/perf/.output/students-desktop.html
   ```

6. For the reads, load each page 10 times with a few quiet minutes in between, and compare the usage in the
   Firebase console.
7. Check that the build name (`main-….js`) is still the same. If a deploy changed it, measure again. For the size of a
   file, raw and compressed:

   ```bash
   curl -s https://britannia-reports-staging.web.app/<file> | wc -c
   curl -s -H 'Accept-Encoding: br' https://britannia-reports-staging.web.app/<file> | wc -c
   ```

8. Clean up. Do not add or delete students or templates on the account between the seed and this step: the script
   compares the counts. Without `--confirm` it only lists.

   ```bash
   npm run perf:cleanup -- --target staging
   npm run perf:cleanup -- --target staging --confirm
   ```

   If it reports different counts because someone did change the account, and no document of the run is left, delete
   the file it names. Until then a new seed is refused. The file is the only record of the run id: do not remove this
   checkout before the clean-up.

9. Close the test Chrome and delete its profile folder.

### Rehearsal on the emulators

Use `--target emulator` and `PERF_TARGET=emulator`, with the emulators running and the app on `http://localhost:4200`.
`npm start` is too slow for the phone profile, so build an optimised version that still talks to the emulators:

```bash
npx ng build --configuration development --optimization --output-hashing all --output-path <folder outside the repo>
```

**Never use a plain `ng build` or `--configuration production` here**: that app talks to the real production project,
and the spec checks only the address. Serve `<folder>/browser` on port 4200 with a server that compresses files and
answers unknown paths with `index.html`.
