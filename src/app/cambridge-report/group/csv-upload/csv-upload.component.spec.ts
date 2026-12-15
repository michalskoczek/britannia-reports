import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CsvUploadComponent, CSV_UNREADABLE_KEY, LoadedCambridgeFile } from './csv-upload.component';
import { translateTestingProviders } from '../../../shared/testing/translate-testing';
import { A2_B1_CSV } from '../../../shared/testing/cambridge-csv-fixtures';
import { CSV_ERROR_KEYS } from '../../../helper/cambridge/csv/read-cambridge-csv';

describe('CsvUploadComponent', () => {
  let fixture: ComponentFixture<CsvUploadComponent>;
  let loaded: LoadedCambridgeFile[];

  const error = (): string | null =>
    (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent?.trim() ?? null;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CsvUploadComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(CsvUploadComponent);
    loaded = [];
    fixture.componentInstance.loaded.subscribe((file: LoadedCambridgeFile) => loaded.push(file));
    fixture.detectChanges();
  });

  it('accepts only CSV files in the picker', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');

    expect(input.accept).toBe('.csv,text/csv');
  });

  it('emits the students of an export with the file name', async () => {
    await fixture.componentInstance.read(new File([A2_B1_CSV], 'a2-b1.csv', { type: 'text/csv' }));
    fixture.detectChanges();

    expect(loaded.length).toBe(1);
    expect(loaded[0].fileName).toBe('a2-b1.csv');
    expect(loaded[0].students[0].report.studentName).toBe('Zuza Adamska');
    expect(error()).toBeNull();
  });

  it('shows why a file was refused and emits nothing', async () => {
    await fixture.componentInstance.read(new File(['Name,Score\nJan,50\n'], 'other.csv'));
    fixture.detectChanges();

    expect(loaded).toEqual([]);
    expect(error()).toBe(CSV_ERROR_KEYS.noName);
  });

  it('reads a file re-saved as Windows-1250', async () => {
    const header = 'Imie_nazwisko,Listening_wynik\n';
    const bytes = new Uint8Array([
      ...new TextEncoder().encode(header),
      0x41,
      0x6e,
      0x69,
      0x61,
      0x20,
      0xa3,
      0xf3,
      0x64,
      0x9f,
      0x2c,
      0x37,
      0x30,
    ]);

    await fixture.componentInstance.read(new File([bytes], 'excel.csv'));

    expect(loaded[0].students[0].report.studentName).toBe('Ania Łódź');
  });

  it('refuses a file without students', async () => {
    await fixture.componentInstance.read(new File([A2_B1_CSV.split('\n')[0] + '\n'], 'header.csv'));
    fixture.detectChanges();

    expect(loaded).toEqual([]);
    expect(error()).toBe(CSV_ERROR_KEYS.noStudents);
  });

  it('says so when the browser cannot read the file', async () => {
    const broken = new File([''], 'gone.csv');
    spyOn(broken, 'arrayBuffer').and.returnValue(Promise.reject(new Error('NotReadableError')));

    await fixture.componentInstance.read(broken);
    fixture.detectChanges();

    expect(error()).toBe(CSV_UNREADABLE_KEY);
  });

  it('clears the message once a good file is read', async () => {
    await fixture.componentInstance.read(new File([''], 'empty.csv'));
    await fixture.componentInstance.read(new File([A2_B1_CSV], 'a2-b1.csv'));
    fixture.detectChanges();

    expect(error()).toBeNull();
  });
});
