# Import CSV wyników Cambridge — kontrakt danych i mapowanie na formularz

Rozpoznanie przed implementacją. §1–§3 opisują plik wejściowy, §4 mapowanie na
rzeczywisty model `CambridgeReportComponent` (zweryfikowane w kodzie), §5 pułapki,
§6 przypadki brzegowe, §7 decyzje do podjęcia.

Wszystkie odwołania do kodu sprawdzone 2026-11-07 na HEAD.

---

## 1. Kontekst

Lektorzy wypełniają wyniki próbnych egzaminów w arkuszu Google. Arkusz liczy wyniki
procentowe, dobiera decyzję wg progów i generuje gotowy plik CSV. Dziś te wartości są
przepisywane do formularza `cambridge-report` ręcznie — import ma to zastąpić.

Jeden wiersz CSV = jeden uczeń = jeden komplet pól formularza. Plik zawiera zwykle całą
grupę (do 100 wierszy).

Import **niczego nie zapisuje i nie generuje**. Wypełnia formularz; lektor sprawdza,
poprawia i sam klika „Pobierz PDF".

---

## 2. Trzy warianty pliku

Grupy egzaminów mają różną liczbę części, więc arkusz ma trzy zakładki eksportu.
Wariant rozpoznajemy **po nagłówku**, nie po nazwie pliku.

| Wariant | Egzaminy | Części | Kolumn |
|---|---|---|---|
| YLE | STARTERS, MOVERS, FLYERS | Listening, Reading, Speaking | 19 |
| A2-B1 | A2 Key for Schools, B1 Preliminary for Schools | + Writing | 22 |
| B2-C1 | B2 First for Schools, C1 Advanced | + Writing, Use of English | 25 |

**Zalecane podejście: nie rozpoznawaj wariantu w ogóle.** Czytaj nagłówek i wyciągaj
części dynamicznie — każda kolumna kończąca się na `_wynik` wyznacza jedną część,
a jej nazwa to prefiks przed `_wynik`. Wariant wynika wtedy z `Rodzaj_egzaminu`, który
i tak decyduje o tym, które `FormArray`e istnieją (§4.3). Dzięki temu dodanie części
w przyszłości nie wymaga zmian w parserze.

---

## 3. Kolumny i formaty

### Stałe (identyczne we wszystkich wariantach)

| Kolumna CSV | Przykład |
|---|---|
| `Imie_nazwisko` | `Anna Alaniak` |
| `Data` | `2026-06-10` |
| `Klasa` | `3b` |
| `Lektor` | `Regina Raczyńska` |
| `Kurs` | `A1.1` |
| `Rodzaj_egzaminu` | `STARTERS` |
| `Komentarz` | `Świetna praca, tak trzymaj!` |
| `Rekomendacja` | `Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.` |
| `Rekomendowany_poziom` | `MOVERS` |
| `Podpis` | `Regina Raczyńska` |

### Powtarzalne — po trzy na każdą część

Dla każdej części `X` (`Listening`, `Reading`, `Use_of_English`, `Writing`, `Speaking`):
`X_data`, `X_wynik`, `X_decyzja`.

### Formaty

| Element | Format | Przykład |
|---|---|---|
| Kodowanie | UTF-8 bez BOM | `Regina Raczyńska` |
| Separator | przecinek | |
| Cudzysłowy | standard CSV | `"Świetna praca, tak trzymaj!"` |
| Data | ISO `YYYY-MM-DD` | `2026-06-10` |
| Wynik | 0–100, kropka dziesiętna, 1 miejsce | `53.8` |
| Puste | pusty string | `,,` |

**Data:** nie parsuj przez `new Date('2026-06-10')` — to parsowanie jako UTC, więc
w strefie UTC+1/+2 `toLocaleDateString('pl-PL')` pokaże 9 czerwca zamiast 10. Buduj datę
lokalną: `new Date(y, m - 1, d)`. Tak samo robią fixtures PDF
(`cambridge-report.fixture.ts:47` — `new Date('2026-02-10T00:00:00')`, z jawną północą).
`CambridgeReportComponent.generatePDF` robi `new Date(form.value.date).toLocaleDateString('pl-PL')`,
więc błąd o jeden dzień trafiłby wprost do PDF-a rodzica.

**Wynik:** w arkuszu zawsze z kropką, ale waliduj. Zamień przecinek na kropkę przed
`parseFloat`, odrzuć spoza 0–100. Do formularza wstaw **liczbę**, nie string —
fixtures używają `score: 68` (`cambridge-report.fixture.ts:47`).

### Fixtures

`fixtures/przyklad-{yle,a2-b1,b2-c1}.csv` — wygenerowane z prawdziwego arkusza.
`przyklad-a2-b1.csv` zawiera dwa przypadki brzegowe: ucznia z nieocenioną sekcją
Speaking i datę Reading inną niż pozostałe.

---

## 4. Mapowanie na model formularza

Model: `CambridgeReportComponent.createForm()`
(`src/app/cambridge-report/cambridge-report.component.ts:442`).

### 4.1 Pola proste

| CSV | Kontrolka | Typ | Źródło listy | Dopasowanie |
|---|---|---|---|---|
| `Imie_nazwisko` | `studentName` | string | — | wprost (jedyne pole `Validators.required`) |
| `Data` | `date` | `Date` | — | parsowanie lokalne |
| `Klasa` | `class` | string | `classes` (13 poz.) | **problem — §5.1** |
| `Lektor` | `teachers` | **`string[]`** | `teachers` (11 poz.) | wprost, ale opakuj w tablicę |
| `Kurs` | `course` | string | `courses` (12 poz.) | po sufiksie — §5.2 |
| `Rodzaj_egzaminu` | `typeOfExam` | string | `examsSelect` | dodaj `Cambridge ` — §5.3 |
| `Komentarz` | `comments` | `FormArray` | — | jeden element |
| `Rekomendacja` | `examRecommendationOptions` | `'1'\|'2'\|'3'` | radio | po treści — §4.4 |
| `Rekomendowany_poziom` | `examRecommendationResult` | string | `examsRecommendations` | normalizacja — §5.4 |
| `Podpis` | `signature` | string | `teachers` | wprost |

Listy: `src/app/shared/select-values.ts` (`classes`, `teachers`, `courses`),
`src/app/shared/exams.ts` (`examsSelect`, `resultOfExam`, `examsRecommendations`).

### 4.2 Decyzje

`X_decyzja` → `resultOfExam` (`exams.ts:17`). Pięć wartości, **identyczne** z tymi
w arkuszu — jedyny słownik, który zgadza się co do znaku:

```
Brawo! Możesz śmiało zdawać!
Kciuk w górę! Powinno Ci dobrze pójść!
Jesteś na dobrej drodze!
Już niewiele Ci brakuje!
Jeszcze warto trochę popracować.
```

Teksty i progi szkoła edytuje w arkuszu (zakładka `Konfiguracja Decyzji`), więc **nie
zaszywaj ich w kodzie importu** — porównuj z `resultOfExam`, a przy braku trafienia
zostaw puste i ostrzeż.

Progi po stronie arkusza (informacyjnie, aplikacja ich nie zna):
<60% · 60–70% · 70–80% · 80–90% · 90–100%, granica należy do wyższego progu.

### 4.3 Sekcje → `FormArray`

Zestaw tablic zależy od `typeOfExam` (`cambridge-report.component.ts:201–233`
i `@if` w szablonie, `cambridge-report.component.html:73–162`):

| Wariant | CSV | `FormArray` | Nagłówek w UI |
|---|---|---|---|
| YLE | `Listening` | `listeningA1Array` | Słuchanie |
| YLE | `Reading` | **`writingAndReadingA1Array`** | Czytanie i Pisanie |
| YLE | `Speaking` | `speakingA1Array` | Mówienie |
| A2-B1 | `Listening` | `listeningA2B1Array` | Słuchanie |
| A2-B1 | `Reading` | `readingA2B1Array` | Czytanie |
| A2-B1 | `Writing` | `writingA2B1Array` | Pisanie |
| A2-B1 | `Speaking` | `speakingA2B1Array` | Mówienie |
| B2-C1 | `Listening` | `listeningB2C1Array` | Listening |
| B2-C1 | `Reading` | `readingB2C1Array` | Reading |
| B2-C1 | `Use_of_English` | `useOfEnglishB2C1Array` | Use of English |
| B2-C1 | `Writing` | `writingB2C1Array` | Writing |
| B2-C1 | `Speaking` | `speakingB2C1Array` | Speaking |

Uwaga na YLE: kolumna nazywa się `Reading`, a tablica `writingAndReadingA1Array` —
w YLE czytanie i pisanie to jedna sekcja egzaminu.

Wiersz tablicy: `{ date: Date, score: number, result: string }`
(`cambridge-report.component.ts:171`).

### 4.4 Rekomendacja

To **nie jest select**, tylko `mat-radio-group` o wartościach `'1'`, `'2'`, `'3'`
(`cambridge-report.component.html:201`). Treści odpowiadają 1:1 wartościom z arkusza:

| `Rekomendacja` w CSV | `examRecommendationOptions` |
|---|---|
| `Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.` | `'1'` |
| `Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.` | `'2'` |
| `Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.` | `'3'` |

Pole `examRecommendationResult` (czyli `Rekomendowany_poziom`) ma sens **tylko przy
opcji `'3'`** — przy `'1'` i `'2'` handler `onCheckboxChangeRecommendation()` je zeruje
(`cambridge-report.component.ts:162`). Jeśli CSV ma wypełniony poziom przy opcji innej
niż 3, zignoruj poziom.

### 4.5 Wzorzec wypełniania

Fixtures PDF robią dokładnie to, co ma robić import — `cambridge-report.fixture.ts:37`:

```ts
A2B1_ARRAYS.forEach((arrayName) => {
  component.addNextExamTerm(arrayName);   // najpierw dodaj wiersze
});
component.addNextComment();

component.form.patchValue({               // potem wypełnij
  studentName: 'Anna Nowak',
  date: new Date('2026-06-12T00:00:00'),
  class: classes[6].value,
  teachers: [teachers[0], teachers[3]],   // tablica
  course: courses[5],
  typeOfExam: ExamTypes.A2_KEY,
  listeningA2B1Array: [{ date, score: 68, result: resultOfExam[2] }],
  comments: ['...'],
  examRecommendationOptions: '3',
  examRecommendationResult: examsRecommendations[3],
});
```

Ten fixture jest też najtańszym sposobem sprawdzenia, czy import wypełnił formularz
poprawnie: `npm run test:capture` renderuje z niego PDF.

---

## 5. Pułapki

### 5.1 `Klasa` — niedopasowanie, którego nie da się rozwiązać heurystyką

W arkuszu `Klasa w szkole` to **pole tekstowe**. W danych testowych: `3b`, `3a`, `4`,
`5a`, `7a`, `6a`, `8a`. W aplikacji to zamknięta lista 13 wartości
(`select-values.ts:5`):

```
Klasa 2…8 szkoły podstawowej   (7 pozycji)
Klasa 1…5 szkoły średniej      (5 pozycji)
Osoba dorosła
```

Sama cyfra **nie wystarcza**, żeby wybrać wpis: `3` pasuje i do „Klasa 3 szkoły
podstawowej", i do „Klasa 3 szkoły średniej". Zakresy nakładają się na 2–5. Litera
oddziału (`a`, `b`) jest w aplikacji nieistotna.

Nie zgaduj. Dopasuj tylko wtedy, gdy wartość jednoznacznie wskazuje jedną pozycję
(pełna nazwa albo cyfra z określeniem szkoły); w przeciwnym razie **zostaw pole puste
i ostrzeż**, pokazując oryginalną wartość z pliku.

Rozwiązanie docelowe jest po stronie arkusza: ta sama lista 13 wartości co w aplikacji.
Warto to zgłosić razem z §5.2 — `students.service` trzyma `class` z tej samej listy
(`context/archive/2026-07-31-student-roster/change.md`), więc spójność opłaca się podwójnie.

### 5.2 `Kurs` — dopasowanie po sufiksie

Arkusz: `A1.1`, `A2.2`, `B2.1`. Aplikacja (`select-values.ts:58`):
`English Amethysts 4 / A1.1`, `English Emeralds 7 / A2.2`, `English Saphires / B2.1`.

Część po ostatnim `/` jest unikalna dla wszystkich 12 kursów (`Pre-A1.1` … `C1.2`), więc
dopasowanie po przyciętym sufiksie jest jednoznaczne i bezpieczne. Uwaga na `Pre-A1.1`
i `A1.1` — porównuj **cały** sufiks, nie przez `includes`.

### 5.3 `Rodzaj_egzaminu` — brakujący prefiks

Arkusz eksportuje `STARTERS`, a `ExamTypes` i `examsSelect` mają `Cambridge STARTERS`
(`exam-type.enum.ts:2`). Doklej `Cambridge ` albo porównuj po obcięciu prefiksu
z obu stron. Dotyczy też `Rekomendowany_poziom`.

### 5.4 `Rekomendowany_poziom` — trzy różnice naraz

`examsRecommendations` (`exams.ts:25`) to **inna lista** niż `examsSelect`:

```
Cambridge STARTERS.
Cambridge A2 Key for Schools (KET).
Cambridge B2 First for Schools (FCE).
```

Względem CSV (`A2 Key for Schools`) różni się prefiksem, skrótem w nawiasie i kropką
na końcu. Normalizuj obie strony przed porównaniem: usuń `Cambridge `, treść w nawiasie
i końcową kropkę.

### 5.5 `selectedTypeOfExam` i `isChecked` nie są w formularzu

To zwykłe pola komponentu (`cambridge-report.component.ts:73` i `:77`), ustawiane
**wyłącznie** w handlerach `onSelectTypeOfExam()` i `onCheckboxChange()`. Sterują `@if`
w szablonie:

- `selectedTypeOfExam` decyduje, czy sekcje z wynikami w ogóle się renderują
  (`cambridge-report.component.html:73`),
- `isChecked` decyduje, czy widać select „Rekomenduję podejście do egzaminu"
  (`:223`).

`patchValue({ typeOfExam })` **nie** ustawi `selectedTypeOfExam`. Formularz będzie miał
poprawne dane, ale lektor zobaczy pusty ekran bez sekcji wyników i uzna, że import nie
zadziałał. Import musi ustawić oba pola jawnie, albo — czyściej — komponent powinien
wyprowadzać je z wartości formularza (`computed` / `valueChanges`), żeby stan UI nie
mógł się rozjechać ze stanem danych. Druga opcja to drobny refaktor, ale usuwa całą
klasę tego błędu; fixtures PDF jej nie wychwycą, bo generują PDF z `form.value`
z pominięciem szablonu.

### 5.6 `FormArray`e startują puste

`createForm()` tworzy `new FormArray([])` dla każdej sekcji i dla `comments`.
`patchValue` na pustej tablicy **nic nie wstawi i nie zgłosi błędu** — trzeba najpierw
`addNextExamTerm(arrayName)` / `addNextComment()`, tyle razy ile wierszy. Wzorzec §4.5.

### 5.7 `teachers` to multi-select

`[multiple]="true"` (`cambridge-report.component.html:31`), a `generatePDF` robi
`teachers.join(', ')` (`:238`). Wartość musi być tablicą. CSV niesie jednego lektora →
`[wartość]`. String przejdzie przez `patchValue` bez błędu i rozsypie się dopiero przy
generowaniu PDF.

---

## 6. Przypadki brzegowe

### 6.1 Puste pola są normalne

- **`Klasa`** — pusta, gdy lektor nie uzupełnił klasy, **albo** gdy dwóch uczniów ma
  identyczne imię i nazwisko (arkusz celowo nie zgaduje).
- **`X_wynik` i `X_decyzja`** — puste, gdy część nie została jeszcze oceniona.
  `X_data` wtedy zwykle **jest** wypełniona. Patrz Zuza w `przyklad-a2-b1.csv`:
  `...,2026-06-10,,`.
  **Nie wstawiaj 0.** Zero to wynik 0%, który arkusz przełożyłby na „Jeszcze warto
  trochę popracować." i taka decyzja trafiłaby do PDF-a rodzica.
  Do rozstrzygnięcia: czy dodawać wiersz z samą datą, czy pomijać sekcję (§7).
- **`Komentarz`, `Rekomendacja`, `Rekomendowany_poziom`, `Podpis`** — opcjonalne.

Wiersz bez `Imie_nazwisko` pomiń w ciszy — to pusty wiersz arkusza, nie błąd.

### 6.2 Daty części bywają różne

Zwykle wszystkie `X_data` równają się `Data`, bo arkusz je kopiuje. Lektor może je
nadpisać, gdy część odbyła się innego dnia. **Czytaj każdą `X_data` osobno.**

### 6.3 Jeden test na sekcję

Formularz pozwala dodać wiele terminów („Dodaj test"), CSV niesie dokładnie jeden.
Import dodaje jeden wiersz na sekcję. Struktura CSV jest gotowa na więcej (`Wynik testu
nr 1`), ale arkusz na razie ich nie eksportuje.

### 6.4 Walidacja pliku

**Odrzuć** plik, gdy: brak wiersza nagłówka, brak `Imie_nazwisko`, brak jakiejkolwiek
kolumny `*_wynik` (to nie jest eksport z arkusza), plik pusty lub sam nagłówek.

**Nie odrzucaj**, gdy: doszła nieznana kolumna (zignoruj), brakuje kolumny opcjonalnej,
wartość nie pasuje do listy (puste + ostrzeżenie), wynik pusty.

Zasada: **odporny, nie rygorystyczny.** Lepiej wypełnić 90% formularza i pokazać, czego
nie dopasowano, niż odrzucić cały plik.

Ostrzeżenia zbieraj na jedną listę i pokaż po imporcie — lektor musi wiedzieć, które
pola ma uzupełnić ręcznie, zanim wygeneruje PDF.

---

## 7. Do rozstrzygnięcia przed implementacją

1. **Parser CSV.** SheetJS nie jest zależnością projektu (`package.json`) — klient
   zakładał, że jest. Dla samego CSV z UTF-8 i cudzysłowami wystarczy własny parser
   (~40 linii, zero zależności, łatwy do przetestowania jednostkowo). SheetJS to ok. 400 kB
   do bundla Angulara za funkcję, której tu nie potrzeba. Rekomendacja: własny parser,
   chyba że w planach jest import `.xlsx` wprost.

2. **Nieoceniona sekcja (§6.1).** Dodawać wiersz z samą datą, czy pomijać sekcję?
   Wiersz z datą jest bliższy prawdzie (egzamin się odbył, wynik jeszcze nie spłynął),
   ale `GenerateTable` musi sobie poradzić z pustym `score` — do sprawdzenia
   w `helper/cambridge/static-function/generate-table.ts`.

3. **Gdzie wgrywa się plik.** Osobna kontrolka nad formularzem, czy obok istniejącego
   `student-picker`? Picker rozwiązuje ten sam problem (wybór ucznia → wypełnienie pól)
   i jego kod jest naturalnym wzorcem — `src/app/students/student-picker/`.

4. **Lista uczniów po wgraniu.** Plik trzeba trzymać w stanie do czasu zamknięcia
   widoku. Pokaż `Imie_nazwisko`, `Klasa`, `Rodzaj_egzaminu`; warto oznaczać uczniów już
   przetworzonych w tej sesji. Przy pliku z jednym uczniem można pominąć listę.

5. **Dialog nadpisania.** `templates/confirm-dialog/` już istnieje i jest używany —
   użyj go zamiast nowego. Komunikat ma mówić konkretnie, co zniknie („Formularz zawiera
   już dane dla: Anna Alaniak"), nie ogólnie „czy na pewno".

6. **Listy kursów i klas w arkuszu** (§5.1, §5.2) — zgłoszenie do szkoły. Dopóki nie
   zostaną ujednolicone, import zgaduje i ostrzega.
