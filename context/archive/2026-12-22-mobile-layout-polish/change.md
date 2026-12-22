---
change_id: mobile-layout-polish
title: Phone layout polish
status: archived
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22T18:10:01Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/167 (roadmap slice S-28, FR-019, FR-023)

### Goal

On a phone the forms are tighter and easier to tap: the same small gap between fields everywhere, full-width buttons, "Generuj PDF" as a round button next to the report's name, and a Cambridge group review that uses the whole width and whose top and bottom bars the teacher can collapse.

Owner feedback with phone screenshots, 2026-12-22.

### Acceptance criteria

All of this is about a phone (below 640 px). Tablet and desktop stay as they are.

**1. Gap between form fields**

- [x] Every form has the same vertical gap between fields as the school-year cards in the development path (course, course level, book): about 20 px from one box to the next
- [x] Checked in: the four report forms (student details, basic information and the other sections), the Cambridge test cards (the gap under the date), the group's shared settings, the template editor, the student add/edit panel
- [x] An error message under a field is still fully readable and does not overlap the next field

**2. Buttons**

- [x] Action buttons take the full width of their container, one under another. Icon buttons, filters, chips and switches keep their size
- [x] Example from the screenshots: the template editor's "Odrzuć", "Zapisz zmiany" and "Użyj w nowym raporcie"
- [x] "Wspólne ustawienia" in the group review is full width too
- [x] Exceptions: the buttons in the group review's bottom bar keep their size, and "Generuj PDF" is a round button (part 3)
- [x] Exception (owner, 2026-12-22): "Dodaj test", "Dodaj komentarz" and the roster's "Dodaj ucznia" stay beside their headings at today's size

**3. "Generuj PDF" as a round button**

- [x] On a phone it is a round button with only an icon, in the row with the report's name, the grade scale and the preview button. The floating button is gone, so nothing covers the form
- [x] It keeps the colours of today's "Generuj PDF" (dark, white icon), not the light ones of the two buttons beside it
- [x] The name and the three buttons fit on one row at 360 px for every report type, in Polish and English: the name may be narrower or the buttons a little smaller
- [x] The same in the group review: the open student's "Generuj PDF" moves from the bottom bar to that row. It is not shown while the student list is on screen
- [x] While required fields are missing it is disabled, and a teacher on a phone can still find out which ones
- [x] It has the accessible name "Generuj PDF", and its icon differs from the preview button's

**4. Group review: bottom bar**

- [x] The bar has a button that collapses and expands it
- [x] Collapsed, it shows only "Uczeń 1 z 2", the previous and next arrows and the expand button, on one row; the form gets the freed height
- [x] It starts expanded and stays as the teacher left it while moving between students
- [x] The collapse button has an accessible name and `aria-expanded`

**5. Group review: top bar and filters**

- [x] The top bar has a collapse button like the bottom one. Collapsed, it shows only "Przegląd grupy" and the expand button; the freed height goes to the list or the form
- [x] It starts expanded and stays as the teacher left it while the group is open; the button has an accessible name and `aria-expanded`
- [x] The header ("Przegląd grupy") uses the full width of its card: no empty strip on the left or right of the file details, the progress and the button
- [x] The space under "Wspólne ustawienia" matches the card's side padding, so the button does not sit on the border
- [x] The filters (Wszyscy, Do przejrzenia, Przejrzane) are on one row that scrolls sideways, like the class filters on the student roster
- [x] The page itself does not scroll sideways at 360 and 390 px

**General**

- [x] Every new label exists in Polish and English
- [x] Checked in the browser at 360 and 390 px, plus one look at 820 and 1280 px to confirm nothing changed there


### Owner's decisions while planning (2026-12-22)

- Missing fields on a phone: a tap on the disabled-looking round button shows a message naming them.
- Full-width buttons are 36 px high.
- Stacked buttons: the main action is at the bottom.
- "Dodaj test", "Dodaj komentarz" and the roster's "Dodaj ucznia" stay beside their headings; add this exception to #167.

### State

- Plan approved 2026-12-22.
- After the last phase continue with `/task 167` from step 5.
