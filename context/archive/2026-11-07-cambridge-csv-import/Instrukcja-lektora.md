# Instrukcja obsługi arkusza raportów Cambridge
### Wszystkie egzaminy: Starters, Movers, Flyers, A2 Key, B1 Preliminary, B2 First, C1 Advanced

> **Zanim zaczniesz:** plik musi być otwarty w **Google Sheets**, nie w Excelu.
> Arkusz opiera się na funkcjach `SORT` i `FILTER`, które działają wyłącznie w Google Sheets.

---

## Skrót — 6 etapów

| Etap | Arkusz | Co robisz |
|---|---|---|
| 1 | Dane uczniów | dodajesz ucznia |
| 2 | Egzamin Cambridge | zapisujesz go na egzamin |
| 3 | arkusz punktacji (np. Movers, B1 Pet) | wpisujesz punkty z zadań |
| 4 | raport (YLE / A2-B1 / B2-C1) | daty, rekomendacja, komentarz, podpis |
| 5 | Export CSV (YLE / A2-B1 / B2-C1) | pobierasz plik na stronę |
| 6 | Egzamin Cambridge | oznaczasz raport jako wysłany |

Wszystko, czego ta instrukcja nie każe wpisywać, liczy się samo — nie nadpisuj tego.

### ⚠️ Najważniejsza zasada kolejności

**Najpierw dodaj wszystkich uczniów i przypisz im egzaminy (etapy 1–2), dopiero potem wpisuj punkty (etap 3).**
Listy uczniów w arkuszach punktacji i raportach są sortowane automatycznie (wg kodu grupy
i nazwiska), a wpisane ręcznie punkty, daty i komentarze **nie przesuwają się razem z uczniami**.
Jeśli po wpisaniu punktów dodasz ucznia, usuniesz go albo zmienisz mu egzamin — lista może się
przesunąć i punkty trafią do innego ucznia.

---

## ETAP 1 — Dodaj ucznia

**Arkusz: `Dane uczniów`** → pierwszy wolny wiersz.

| Kolumna | Pole | Uwagi |
|---|---|---|
| A | Kod grupy wg EduSky | **wymagane**, lista rozwijana |
| B | Imię | **wymagane** |
| C | Nazwisko | **wymagane** |
| D | Lektor | lista rozwijana |
| E | Kurs | np. A1.1, B1.2 |
| F | Szkoła | |
| G | Klasa w szkole | **trafia do pola „Klasa" na stronie** |
| H–K | Podręcznik, ocena, gotowość, ścieżka | listy rozwijane |

Uczeń bez kodu grupy, imienia albo nazwiska nie pojawi się w dalszych arkuszach.
Jeśli dwóch uczniów ma identyczne imię i nazwisko, klasa i wyniki nie zostaną dopasowane — trzeba
ich rozróżnić (np. dopisać inicjał drugiego imienia).

---

## ETAP 2 — Zapisz ucznia na egzamin

**Arkusz: `Egzamin Cambridge`** — kolumny A–E wypełniają się same.

| Kolumna | Pole |
|---|---|
| **F** | **Rodzaj egzaminu** — decyduje, do którego arkusza trafi uczeń |
| G | Rekomendowany egzamin (opcjonalnie) |
| H | Decyzja rodzica |

| Wybór w kolumnie F | Arkusz punktacji | Raport | Eksport |
|---|---|---|---|
| Cambridge STARTERS | Starters | Raport Cambridge YLE | Export CSV YLE |
| Cambridge MOVERS | Movers | Raport Cambridge YLE | Export CSV YLE |
| Cambridge FLYERS | Flyers | Raport Cambridge YLE | Export CSV YLE |
| Cambridge A2 Key for Schools | A2 Key | Raport Cambridge A2-B1 | Export CSV A2-B1 |
| Cambridge B1 Preliminary for Schools | B1 Pet | Raport Cambridge A2-B1 | Export CSV A2-B1 |
| Cambridge B2 First for Schools | B2 First | Raport Cambridge B2-C1 | Export CSV B2-C1 |
| Cambridge C1 Advanced | C1 Advanced | Raport Cambridge B2-C1 | Export CSV B2-C1 |

---

## ETAP 3 — Wpisz punkty

Uczeń pojawia się w arkuszu punktacji sam (kolumny A–F). Wpisujesz **tylko punkty za zadania**.
Kolumny „Razem" i „%" liczą się same. Dopóki sekcja jest pusta, wynik % też jest pusty (nie 0%).

### Starters
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G–J (po 5) | 20 |
| Reading and writing | M–Q (po 5) | 25 |
| Speaking | T–V (po 5) | 15 |

### Movers
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G–K (po 5) | 25 |
| Reading and writing | N (5), O (6), P (6), Q (5), R (7), S (10) | 39 |
| Speaking | V–X (po 5) | 15 |

### Flyers
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G–K (po 5) | 25 |
| Reading and writing | N (10), O (5), P (6), Q (10), R (7), S (5), T (5) | 48 |
| Speaking | W–Y (po 5) | 15 |

### A2 Key
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G–K (po 5) | 25 |
| Reading | N (6), O (7), P (5), Q (6), R (6) | 30 |
| Writing | U (15), V (15) | 30 |
| Speaking | Y–AB (po 5) | 20 |

### B1 Pet (Preliminary)
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G (7), H (6), I (6), J (6) | 25 |
| Reading | M–P (po 5), Q (6), R (6) | 32 |
| Writing | U (20), V (20) | 40 |
| Speaking | Y–AB (po 5) | 20 |

### B2 First
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G (8), H (10), I (5), J (7) | 30 |
| Reading & Use of English | M–S (zad. 1–7) | — |
| → liczone jako Reading | zad. 1, 5, 6, 7 (M, Q, R, S) | 42 |
| → liczone jako Use of English | zad. 2, 3, 4 (N, O, P) | 28 |
| Writing | X–AE (8 kryteriów po 0–5) | 40 |
| Speaking | AH–AL (po 5) | 25 |

### C1 Advanced
| Sekcja | Kolumny | Max |
|---|---|---|
| Listening | G (6), H (8), I (6), J (10) | 30 |
| Reading & Use of English | M–T (zad. 1–8) | — |
| → liczone jako Reading | zad. 1, 5, 6, 7, 8 (M, Q, R, S, T) | 50 |
| → liczone jako Use of English | zad. 2, 3, 4 (N, O, P) | 28 |
| Writing | Y–AF (8 kryteriów po 0–5) | 40 |
| Speaking | AI–AN (po 5) | 30 |

W B2 i C1 zadania Reading i Use of English wpisujesz po kolei w jednym bloku — podział na dwa
wyniki robi się sam, zgodnie ze schematem oceniania Cambridge.

---

## ETAP 4 — Uzupełnij raport

Wszystkie trzy raporty działają tak samo. Kolumny A–F i wyniki % wypełniają się same.
Dla każdej części egzaminu są trzy kolumny: **Data → Wynik % → Decyzja**.

### Co wpisujesz

| Co | Gdzie |
|---|---|
| **Data egzaminu** | **kolumna G** (pierwsza data) — obowiązkowo |
| Daty pozostałych części | nic — kopiują się z kolumny G. Zmień tylko, jeśli część była innego dnia |
| Rekomendacje egzaminacyjne | lista rozwijana |
| Rekomenduję podejście do egzaminu | lista rozwijana |
| Komentarz | tekst |
| Podpis | tekst |

| Raport | Części (Data / Wynik / Decyzja) | Rekom. / Poziom / Komentarz / Podpis |
|---|---|---|
| YLE | Słuchanie G–I, Czytanie i pisanie J–L, Mówienie M–O | P, Q, R, S |
| A2-B1 | Listening G–I, Reading J–L, Writing M–O, Speaking P–R | S, T, U, V |
| B2-C1 | Listening G–I, Reading J–L, Use of English M–O, Writing P–R, Speaking S–U | V, W, X, Y |

### Decyzje

Dobierają się same wg wyniku procentowego (wspólne progi dla wszystkich egzaminów):

| Wynik | Decyzja |
|---|---|
| poniżej 60% | Jeszcze warto trochę popracować. |
| 60–69,9% | Już niewiele Ci brakuje! |
| 70–79,9% | Jesteś na dobrej drodze! |
| 80–89,9% | Kciuk w górę! Powinno Ci dobrze pójść! |
| 90–100% | Brawo! Możesz śmiało zdawać! |

Wynik równy granicy należy do wyższego progu. Progi i teksty zmienia się w arkuszu `Konfiguracja Decyzji`.

### Ręczne zmiany (daty i decyzje)

- Decyzję zmieniasz, wybierając inną opcję z listy rozwijanej.
- Datę części zmieniasz, wpisując lub wybierając inną datę.
- **Ręcznie zmienione komórki podświetlają się na żółto.**
- Po ręcznej zmianie komórka przestaje się aktualizować sama (np. po poprawce punktów decyzja się nie zmieni).
  **Przywrócenie automatu:** skopiuj tę samą kolumnę z innego wiersza (Ctrl+C) i wklej do zmienionej komórki (Ctrl+V).

---

## ETAP 5 — Pobierz plik CSV

Każda grupa egzaminów ma własny arkusz eksportu — tu **nic nie wpisujesz**.

1. Otwórz właściwą zakładkę: `Export CSV YLE`, `Export CSV A2-B1` albo `Export CSV B2-C1`.
2. Zaznacz nagłówek i wypełnione wiersze (bez pustych poniżej).
3. **Plik → Pobierz → Wartości rozdzielane przecinkami (.csv)**.
4. Wgraj plik na stronę szkoły.

| Eksport | Części w pliku |
|---|---|
| YLE | Listening, Reading, Speaking |
| A2-B1 | Listening, Reading, Writing, Speaking |
| B2-C1 | Listening, Reading, Use_of_English, Writing, Speaking |

Każda część ma trzy kolumny: `_data`, `_wynik` (0–100, kropka dziesiętna), `_decyzja`.
Stałe kolumny: `Imie_nazwisko`, `Data`, `Klasa`, `Lektor`, `Kurs`, `Rodzaj_egzaminu`,
`Komentarz`, `Rekomendacja`, `Rekomendowany_poziom`, `Podpis`.

---

## ETAP 6 — Zamknij sprawę

W `Egzamin Cambridge`: **I** Wygenerowany raport → Tak, **J** Wysłany do rodziców → Tak.

---

## Najczęstsze problemy

**Uczeń nie pojawia się w arkuszu punktacji / raporcie** — sprawdź kolumnę F w `Egzamin Cambridge`
oraz czy w `Dane uczniów` są kod grupy, imię i nazwisko.

**Wynik % jest pusty mimo wpisanych punktów** — sprawdź, czy punkty trafiły do kolumn z tabel
w Etapie 3, a nie do „Razem" lub „%". Sprawdź też, czy uczeń nie ma „bliźniaka" o tym samym imieniu i nazwisku.

**Błąd „Wynik tablicowy nie został rozszerzony…"** — ktoś wpisał coś w kolumny A–F arkusza
punktacji lub raportu. Wyczyść tę komórkę.

**Pojemność** — arkusz obsługuje do 100 uczniów.

---

## Czego NIE dotykać

- kolumn **A–F** w arkuszach punktacji i raportach
- kolumn **„Razem"** i **„%"** w arkuszach punktacji
- kolumn z **wynikiem %** w raportach
- arkuszy **Export CSV**
- arkuszy **Konfiguracja…** (poza świadomą zmianą progów w `Konfiguracja Decyzji`)
