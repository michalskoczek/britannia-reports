# Import CSV wyników Cambridge — specyfikacja dla implementacji

> **Częściowo nieaktualne od 2026-12-02.** Pierwszeństwo ma `change.md` („Decyzje z 2026-12-02"):
> własny parser zamiast SheetJS (§1, §7), `Rekomendacja` to radio, nie select (§3), przegląd grupy
> zamiast wyboru jednego ucznia (§6.5, §8).

Dokument dla osoby/agenta implementującego import CSV na stronie szkoły (formularz
„Wyniki próbnych egzaminów Cambridge”). Opisuje kontrakt danych, nie implementację.

---

## 1. Kontekst

Lektorzy wypełniają wyniki egzaminów w Google Sheets. Arkusz generuje gotowy plik CSV.
Obecnie wyniki są przepisywane do formularza ręcznie — import CSV ma to zastąpić.

**Zakres funkcjonalności:** użytkownik wgrywa plik CSV → strona parsuje go (SheetJS) →
wypełnia pola formularza. Jeden wiersz CSV = jeden raport = jeden komplet pól formularza.
Plik może zawierać wielu uczniów (do 100 wierszy).

**Czego import NIE robi:** nie zapisuje nic automatycznie. Po wypełnieniu formularza
użytkownik widzi dane, może je poprawić i dopiero wtedy zatwierdza.

---

## 2. Trzy warianty pliku

Grupy egzaminów mają różną liczbę części, więc istnieją **trzy warianty CSV**.
Wariant rozpoznajemy po nagłówku, a **nie** po nazwie pliku.

| Wariant | Egzaminy | Części | Kolumn |
|---|---|---|---|
| YLE | STARTERS, MOVERS, FLYERS | Listening, Reading, Speaking | 19 |
| A2-B1 | A2 Key for Schools, B1 Preliminary for Schools | + Writing | 22 |
| B2-C1 | B2 First for Schools, C1 Advanced | + Writing, Use of English | 25 |

**Detekcja wariantu:** po obecności kolumn `Use_of_English_wynik` (→ B2-C1),
następnie `Writing_wynik` (→ A2-B1), w przeciwnym razie YLE.

Lepsze podejście: **nie zakładaj wariantu w ogóle.** Czytaj nagłówek i wyciągaj części
dynamicznie — każda kolumna kończąca się na `_wynik` wyznacza jedną część, a jej nazwa to
prefiks przed `_wynik`. Wtedy dodanie nowej części w przyszłości nie wymaga zmian w kodzie.

---

## 3. Kolumny

### Stałe (identyczne we wszystkich wariantach)

| Kolumna CSV | Pole formularza | Typ | Uwagi |
|---|---|---|---|
| `Imie_nazwisko` | Imię i nazwisko ucznia* | tekst | imię i nazwisko sklejone spacją |
| `Data` | Wybierz datę (Podstawowe informacje) | data | główna data egzaminu |
| `Klasa` | Klasa | select | **może być puste** — patrz 6.2 |
| `Lektor` | Lektor | select | |
| `Kurs` | Kurs | select | np. `A1.1`, `B2.1` |
| `Rodzaj_egzaminu` | Rodzaj egzaminu | select | **bez prefiksu „Cambridge ”** — patrz 6.1 |
| `Komentarz` | Komentarz do wyników testów | tekst | jeden komentarz; pole na stronie jest listą — patrz 6.4 |
| `Rekomendacja` | Rekomendacje egzaminacyjne | select | pełne zdanie |
| `Rekomendowany_poziom` | Rekomenduję podejście do egzaminu | select | bez prefiksu „Cambridge ” |
| `Podpis` | Podpis | tekst | |

### Powtarzalne — po trzy na każdą część

Dla każdej części `X` z listy (`Listening`, `Reading`, `Use_of_English`, `Writing`, `Speaking`):

| Kolumna CSV | Pole formularza | Typ |
|---|---|---|
| `X_data` | Data | data |
| `X_wynik` | Wynik testu nr 1 w % | liczba |
| `X_decyzja` | Decyzja | select |

**Kolejność w pliku** odpowiada kolejności sekcji na stronie:
- YLE: Listening, Reading, Speaking
- A2-B1: Listening, Reading, Writing, Speaking
- B2-C1: Listening, Reading, Use_of_English, Writing, Speaking

**Mapowanie nazw na etykiety na stronie (YLE):** `Listening` → „Słuchanie”,
`Reading` → „Czytanie i Pisanie”, `Speaking` → „Mówienie”.
W pozostałych wariantach etykiety są angielskie, zgodnie z nazwą kolumny
(`Use_of_English` → „Use of English”).

---

## 4. Formaty wartości

| Element | Format | Przykład |
|---|---|---|
| Kodowanie | UTF-8 (bez BOM) | polskie znaki: `Regina Raczyńska` |
| Separator kolumn | przecinek | |
| Cudzysłowy | standardowe CSV — pole z przecinkiem w cudzysłowie | `"Świetna praca, tak trzymaj!"` |
| Data | **ISO `YYYY-MM-DD`** | `2026-06-10` |
| Wynik % | liczba 0–100, **kropka** dziesiętna, 1 miejsce | `53.8`, `100.0` |
| Puste pole | pusty string | `,,` |

**Uwaga o dacie:** formularz wyświetla `DD.M.RRRR`, ale CSV zawsze używa ISO. Konwersja
jest po stronie strony. Nie parsuj daty przez `new Date(string)` — w części przeglądarek
daje to przesunięcie o strefę czasową i datę o dzień wcześniej. Rozbij string na części
i zbuduj datę lokalną.

**Uwaga o wyniku:** to zawsze liczba z kropką, ale waliduj. Jeśli lektor zmieni ustawienia
regionalne arkusza, może pojawić się przecinek. Bezpiecznie: zamień przecinek na kropkę
przed `parseFloat`, odrzuć wartości spoza 0–100.

---

## 5. Przykładowe pliki

W katalogu `fixtures/` są trzy gotowe pliki do testów:
`przyklad-yle.csv`, `przyklad-a2-b1.csv`, `przyklad-b2-c1.csv`.

Plik A2-B1 celowo zawiera dwa przypadki brzegowe: ucznia z pustą sekcją Speaking
oraz datę Reading inną niż pozostałe.

---

## 6. Przypadki brzegowe — to jest najważniejsza część dokumentu

### 6.1 Wartości select nie są identyczne z CSV

CSV ma `STARTERS`, a lista na stronie `Cambridge STARTERS`. Prefiks „Cambridge ” jest
usuwany przy eksporcie (dotyczy `Rodzaj_egzaminu` i `Rekomendowany_poziom`).

Dopasowanie powinno być odporne: ignoruj wielkość liter, obetnij białe znaki, ignoruj
opcjonalny prefiks „Cambridge ”. Nie dopasowuj po samym `===`.

Wartości `Rodzaj_egzaminu` w CSV (7 możliwych):
```
STARTERS · MOVERS · FLYERS · A2 Key for Schools
B1 Preliminary for Schools · B2 First for Schools · C1 Advanced
```

Wartości `X_decyzja` (5 możliwych, identyczne dla wszystkich egzaminów):
```
Jeszcze warto trochę popracować.
Już niewiele Ci brakuje!
Jesteś na dobrej drodze!
Kciuk w górę! Powinno Ci dobrze pójść!
Brawo! Możesz śmiało zdawać!
```
Kropka/wykrzyknik na końcu są częścią wartości. Te teksty **mogą się zmienić** — szkoła
edytuje je w arkuszu. Dlatego nie waliduj ich przeciwko zaszytej liście. Jeśli wartość
z CSV nie pasuje do żadnej opcji selecta, zostaw pole puste i pokaż ostrzeżenie — nie
blokuj całego importu.

Wartości `Rekomendacja` to pełne, długie zdania — tym bardziej nie zaszywaj ich w kodzie.

### 6.2 Pola, które bywają puste

Puste pole jest **normalne**, nie jest błędem:

- **`Klasa`** — puste, gdy lektor nie uzupełnił klasy w arkuszu, **albo** gdy dwóch uczniów
  ma identyczne imię i nazwisko (arkusz wtedy celowo nie zgaduje). Formularz zostaw pusty.
- **`X_wynik` i `X_decyzja`** — puste, gdy część egzaminu nie została jeszcze oceniona.
  Wtedy `X_data` zwykle **jest wypełniona** (kopiuje się z daty głównej). Patrz przykład
  Zuzy w `przyklad-a2-b1.csv`: `...,2026-06-10,,` — data jest, wyniku i decyzji nie ma.
  **Nie traktuj tego jako 0%.** Zero i brak oceny to co innego.
- **`Komentarz`, `Rekomendacja`, `Rekomendowany_poziom`, `Podpis`** — opcjonalne.

Jedyne pole, bez którego wiersz nie ma sensu, to `Imie_nazwisko`. Wiersz z pustym
`Imie_nazwisko` pomiń w ciszy — to pusty wiersz arkusza, nie błąd.

### 6.3 Daty części bywają różne

Najczęściej wszystkie `X_data` są równe `Data`, bo arkusz kopiuje je automatycznie.
Ale lektor może je nadpisać, gdy część odbyła się innego dnia. **Czytaj każdą `X_data`
osobno**, nie podstawiaj daty głównej do wszystkich sekcji.

### 6.4 Formularz ma listy „Dodaj test” / „Dodaj komentarz”, CSV ma jedną wartość

Każda sekcja na stronie pozwala dodać wiele testów, a komentarzy może być kilka.
CSV niesie **dokładnie jeden test na sekcję i jeden komentarz**. Import wypełnia
pierwszą pozycję i nie tworzy kolejnych.

**Decyzja klienta: nadpisywanie z potwierdzeniem.** Jeśli formularz zawiera już
jakiekolwiek dane, przed wypełnieniem pokaż dialog z informacją, że import je nadpisze,
i poproś o potwierdzenie. Po anulowaniu formularz zostaje bez zmian.

Dialog powinien mówić konkretnie, co zniknie (np. „Formularz zawiera już dane dla:
Anna Alaniak. Import zastąpi wszystkie wypełnione pola.”), a nie ogólnie „czy na pewno”.
Jeśli formularz jest pusty, wypełnij go bez pytania.

### 6.5 Plik z wieloma uczniami

Formularz obsługuje jednego ucznia naraz, a CSV ma zwykle wielu (cała grupa).

**Decyzja klienta: lista wyboru po wgraniu.** Po wczytaniu pliku pokaż listę uczniów
z pliku. Użytkownik klika jednego, formularz się wypełnia. Można wrócić do listy
i wybrać kolejnego — plik zostaje wczytany w pamięci, bez ponownego wgrywania.

Implikacje:
- Wczytany plik trzeba trzymać w stanie aplikacji do czasu zamknięcia widoku.
- Na liście pokaż to, co pozwoli rozróżnić uczniów: `Imie_nazwisko`, `Klasa`,
  `Rodzaj_egzaminu`. Warto oznaczyć uczniów już przetworzonych w tej sesji.
- Wybranie ucznia, gdy formularz jest wypełniony, uruchamia dialog z 6.4.
- Plik może zawierać jednego ucznia — wtedy można pominąć listę i wypełnić od razu.

### 6.6 Zamknięte listy a wartości z arkusza — uwaga krytyczna

Pola `Klasa`, `Lektor` i `Kurs` na stronie są **zamkniętymi listami**. Tymczasem w arkuszu:

| Pole | Stan w arkuszu | Ryzyko niedopasowania |
|---|---|---|
| `Lektor` | lista rozwijana (Regina Raczyńska, Adam Sikorski) | niskie |
| `Kurs` | **pole tekstowe** — lektor wpisuje ręcznie | **wysokie** |
| `Klasa` | **pole tekstowe** — lektor wpisuje ręcznie | **wysokie** |

Lektor może wpisać `3b`, `3B`, `III b` albo `klasa 3b` — każda z tych wartości nie trafi
w opcję listy przy porównaniu dosłownym. W danych testowych widać już niespójność:
`3b`, `3a`, `4`, `5a`, `7a`.

Dlatego dopasowanie dla tych trzech pól musi być odporne:
1. obetnij białe znaki, zignoruj wielkość liter,
2. przy braku trafienia spróbuj dopasowania po usunięciu spacji i znaków niealfanumerycznych,
3. przy dalszym braku trafienia **zostaw pole puste i pokaż ostrzeżenie** z oryginalną
   wartością z pliku (np. „Nie rozpoznano klasy »III b« — wybierz ręcznie”).

Nigdy nie odrzucaj z tego powodu całego wiersza ani nie podstawiaj pierwszej opcji z listy.

**Rekomendacja poza kodem strony:** docelowo warto dodać w arkuszu listy rozwijane dla
`Kurs` i `Klasa w szkole`, z wartościami identycznymi jak na stronie. Wtedy problem znika
u źródła, a import przestaje zgadywać. Wymaga to od klienta podania listy dopuszczalnych
kursów i klas.

### 6.7 Walidacja pliku

Odrzuć plik i pokaż czytelny komunikat, gdy:
- nie ma wiersza nagłówka albo brakuje `Imie_nazwisko`,
- nie ma żadnej kolumny `*_wynik` (czyli plik nie jest eksportem z arkusza),
- plik jest pusty albo ma tylko nagłówek.

Nie odrzucaj pliku, gdy:
- doszła nieznana kolumna (zignoruj ją — arkusz może zyskać nowe pola),
- brakuje kolumny opcjonalnej,
- wartość selecta nie pasuje (zostaw puste + ostrzeżenie),
- wynik jest pusty.

Zasada: **import ma być odporny, a nie rygorystyczny.** Lepiej wypełnić 90% formularza
i pokazać, czego nie udało się dopasować, niż odrzucić cały plik.

---

## 7. Uwagi techniczne

- **SheetJS** parsuje ten CSV bez konfiguracji. Nagłówek jest jednowierszowy, nazwy kolumn
  unikalne, bez scaleń i bez wielopoziomowych nagłówków — specjalnie pod to zaprojektowane.
- Czytaj kolumny **po nazwie z nagłówka**, nigdy po indeksie. Warianty mają różną liczbę
  kolumn, a kolejność może się zmienić.
- Nazwy kolumn mogą w przyszłości dojść (nowe części egzaminu). Nie zakładaj stałej liczby.
- Plik ma maksymalnie 100 wierszy — nie trzeba optymalizować wydajności.

---

## 8. Decyzje klienta (ustalone)

| Pytanie | Decyzja | Gdzie opisane |
|---|---|---|
| Wielu uczniów w pliku | lista wyboru po wgraniu, formularz wypełnia się po kliknięciu ucznia | 6.5 |
| Formularz już wypełniony | dialog z informacją o nadpisaniu + potwierdzenie | 6.4 |
| `Klasa`, `Lektor`, `Kurs` na stronie | zamknięte listy → wymagane odporne dopasowanie | 6.6 |

### Otwarte

- **Lista dopuszczalnych kursów i klas** — potrzebna, żeby dodać listy rozwijane w arkuszu
  i wyeliminować niedopasowania u źródła (6.6). Do czasu jej otrzymania import musi
  dopasowywać wartości elastycznie i ostrzegać o nierozpoznanych.
