/**
 * The three CSV exports of the Cambridge results spreadsheet (S-15), byte for byte as the school
 * sends them: YLE (two students, STARTERS and MOVERS), A2-B1 (an unmarked Speaking and a Reading on
 * another day) and B2-C1 (five parts). Test data, not real students (owner, 2026-12-02). Copied from
 * `context/changes/cambridge-csv-import/fixtures/`, which is archived with the change.
 */

export const YLE_CSV = 'Imie_nazwisko,Data,Klasa,Lektor,Kurs,Rodzaj_egzaminu,Listening_data,Listening_wynik,Listening_decyzja,Reading_data,Reading_wynik,Reading_decyzja,Speaking_data,Speaking_wynik,Speaking_decyzja,Komentarz,Rekomendacja,Rekomendowany_poziom,Podpis\n' +
  'Anna Alaniak,2026-06-10,3b,Regina Raczyńska,A1.1,STARTERS,2026-06-10,65.0,Już niewiele Ci brakuje!,2026-06-10,96.0,Brawo! Możesz śmiało zdawać!,2026-06-10,53.3,Jeszcze warto trochę popracować.,"Świetna praca, tak trzymaj!",Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.,STARTERS,Regina Raczyńska\n' +
  'Asia Nowak,2026-06-10,3a,Regina Raczyńska,A1.2,MOVERS,2026-06-10,100.0,Brawo! Możesz śmiało zdawać!,2026-06-10,53.8,Jeszcze warto trochę popracować.,2026-06-10,40.0,Jeszcze warto trochę popracować.,"Świetna praca, tak trzymaj!",Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.,MOVERS,Regina Raczyńska\n';

export const A2_B1_CSV = 'Imie_nazwisko,Data,Klasa,Lektor,Kurs,Rodzaj_egzaminu,Listening_data,Listening_wynik,Listening_decyzja,Reading_data,Reading_wynik,Reading_decyzja,Writing_data,Writing_wynik,Writing_decyzja,Speaking_data,Speaking_wynik,Speaking_decyzja,Komentarz,Rekomendacja,Rekomendowany_poziom,Podpis\n' +
  'Zuza Adamska,2026-06-10,5a,Adam Sikorski,A2.1,A2 Key for Schools,2026-06-10,60.0,Już niewiele Ci brakuje!,2026-06-12,70.0,Jesteś na dobrej drodze!,2026-06-10,90.0,Brawo! Możesz śmiało zdawać!,2026-06-10,,,"Świetna praca, tak trzymaj!",Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.,A2 Key for Schools,Adam Sikorski\n';

export const B2_C1_CSV = 'Imie_nazwisko,Data,Klasa,Lektor,Kurs,Rodzaj_egzaminu,Listening_data,Listening_wynik,Listening_decyzja,Reading_data,Reading_wynik,Reading_decyzja,Use_of_English_data,Use_of_English_wynik,Use_of_English_decyzja,Writing_data,Writing_wynik,Writing_decyzja,Speaking_data,Speaking_wynik,Speaking_decyzja,Komentarz,Rekomendacja,Rekomendowany_poziom,Podpis\n' +
  'Ewa Cichy,2026-06-10,7a,Adam Sikorski,B2.1,B2 First for Schools,2026-06-10,80.0,Kciuk w górę! Powinno Ci dobrze pójść!,2026-06-10,100.0,Brawo! Możesz śmiało zdawać!,2026-06-10,50.0,Jeszcze warto trochę popracować.,2026-06-10,50.0,Jeszcze warto trochę popracować.,2026-06-10,100.0,Brawo! Możesz śmiało zdawać!,"Świetna praca, tak trzymaj!",Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.,B2 First for Schools,Adam Sikorski\n';
