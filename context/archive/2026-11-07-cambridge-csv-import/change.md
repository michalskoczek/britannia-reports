---
change_id: cambridge-csv-import
title: Import wyników próbnych egzaminów Cambridge z pliku CSV do formularza raportu
status: archived
created: 2026-11-07
updated: 2026-12-15
archived_at: 2026-12-15T12:56:08Z
---

## Notes

- **Plan approved 2026-12-14.**
- After the last phase continue with `/task 90` from step 5.
- **Issue:** https://github.com/michalskoczek/britannia-reports/issues/90 (roadmap S-15).
- **Acceptance criteria (issue #90):**
  - All three export variants are recognised from the file; there is no column mapping or separator choice
  - The teacher sets common values once and can review, correct, skip and restore each student
  - A value that matches no option stays empty and is listed as a warning; it never rejects the file
  - An unmarked part stays empty and is never 0%
  - The file is processed in the browser and is not stored
  - Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
  - Every new label exists in Polish and English
- **Owner's planning answers (2026-12-14):** file decision wins, an empty one with a score is
  proposed from the thresholds (PRD #6); recommendation from the file only (PRD #7); shared settings
  are date, course, teachers, signature, exam type stays per student; the student is edited in the
  existing Cambridge form; a single student's PDF is available in S-15 (not for a skipped student);
  leaving an open group always asks; one E2E test.

> **Zmiana 2026-12-02 — czytaj przed resztą.** Przegląd grupy zastępuje wybór jednego ucznia
> z listy. Szczegóły w sekcji „Decyzje z 2026-12-02"; tam, gdzie reszta pliku, SPEC albo
> `research.md` mówią inaczej, obowiązuje ta sekcja.

- **Outcome (pierwotny, 2026-10-18):** lektor wgrywa plik CSV wyeksportowany z arkusza Google, wybiera ucznia
  z listy w pliku, a formularz `cambridge-report` wypełnia się jego danymi i wynikami.
  Dziś te same wartości są przepisywane ręcznie, pole po polu.
- **Dotyczy wyłącznie** `src/app/cambridge-report/`. Pozostałe trzy typy raportów
  (`semestr-report`, `year-report`, `teddy-eddie-report`) są poza zakresem.
- **Źródło danych:** arkusz Google „Raporty Cambridge" prowadzony przez lektorów.
  Arkusz ma trzy zakładki eksportu (`Export CSV YLE`, `Export CSV A2-B1`,
  `Export CSV B2-C1`), po jednej na grupę egzaminów. Kontrakt danych, przypadki
  brzegowe i zweryfikowane mapowanie na model formularza: `research.md`.
- **Fixtures:** `fixtures/przyklad-{yle,a2-b1,b2-c1}.csv` — trzy warianty pliku,
  wygenerowane z prawdziwego arkusza. `przyklad-a2-b1.csv` celowo zawiera dwa
  przypadki brzegowe (nieoceniona sekcja Speaking, data Reading inna niż pozostałe).
  **To dane testowe, nie prawdziwi uczniowie** (potwierdzone 2026-12-02); „z prawdziwego
  arkusza" dotyczy arkusza, nie osób. Potwierdzenie obejmuje tylko te trzy pliki.

### Decyzje z 2026-12-02

- **Przegląd grupy zamiast wyboru jednego ucznia.** Po wgraniu pliku lektor widzi całą grupę,
  przegląda i poprawia raporty po kolei, może pominąć ucznia i pobiera komplet PDF-ów (jeden ZIP
  albo osobne pliki). Zastępuje to pierwszy wiersz tabeli „Decyzje klienta" poniżej oraz
  `SPEC-import-csv.md` §6.5 i odpowiadający mu wiersz §8. Reszta SPEC obowiązuje.
- **Progi decyzji:** poniżej 60% „Jeszcze warto trochę popracować.", od 60% „Już niewiele Ci
  brakuje!", od 70% „Jesteś na dobrej drodze!", od 80% „Kciuk w górę! Powinno Ci dobrze pójść!",
  od 90% „Brawo! Możesz śmiało zdawać!". Wynik równy granicy należy do wyższego progu.
  Teksty są te same co w `src/app/shared/exams.ts`; teksty z makiety nie obowiązują.
- **Gdy SPEC i `research.md` się różnią, obowiązuje kod.** W szczególności: własny parser CSV,
  bez SheetJS; `Rekomendacja` to radio, nie select.
- **ZIP wymaga nowej zależności** — wybór biblioteki do zatwierdzenia przy planowaniu.

### Decyzje klienta (ustalone 2026-10-18)

| Pytanie | Decyzja |
|---|---|
| Plik zawiera wielu uczniów, formularz obsługuje jednego | Po wgraniu lista wyboru; kliknięcie ucznia wypełnia formularz; można wrócić i wziąć kolejnego |
| Formularz jest już wypełniony | Dialog z informacją, co zostanie nadpisane, i potwierdzeniem |
| `Klasa`, `Lektor`, `Kurs` na stronie | Zamknięte listy — import musi dopasowywać wartości, nie wpisywać ich |

### Ustalenia techniczne, które zmieniają kształt zadania

Wynikają z lektury kodu (`research.md` §4), nie z założeń:

1. **Słowniki arkusza i aplikacji się rozjeżdżają.** `Klasa` i `Kurs` w arkuszu to
   pola tekstowe (`3b`, `A1.1`), a w aplikacji zamknięte listy
   (`Klasa 3 szkoły podstawowej`, `English Amethysts 4 / A1.1`). Dopasowanie
   dosłowne nie zadziała dla żadnej z tych dwóch kolumn.
2. **`selectedTypeOfExam` i `isChecked` to pola komponentu, nie formularza.**
   Sterują `@if` w szablonie i są ustawiane wyłącznie w handlerach zdarzeń.
   `patchValue` samego `typeOfExam` nie wyrenderuje sekcji z wynikami.
3. **`FormArray`e sekcji startują puste.** Import musi dodać wiersz przez
   `addNextExamTerm()` zanim go wypełni.
4. **`teachers` jest multi-select** (`[multiple]="true"`) — wartością jest tablica.

### Otwarte

- **Lista dopuszczalnych kursów i klas po stronie szkoły.** Docelowo arkusz powinien
  mieć te same listy rozwijane co aplikacja (`src/app/shared/select-values.ts`) —
  wtedy problem #1 znika u źródła. Właściciel: dyrektor szkoły. Do czasu ustalenia
  import dopasowuje heurystycznie i ostrzega o nierozpoznanych wartościach.
- ~~**Parser CSV.**~~ Rozstrzygnięte 2026-12-02: własny parser, bez SheetJS.
- **Nieoceniona część egzaminu:** wiersz z samą datą czy pominięcie sekcji —
  patrz `research.md` §7 pkt 2. Nigdy 0%.
