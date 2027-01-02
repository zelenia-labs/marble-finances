import { inject, Injectable } from '@angular/core';
import { ChangelogEntry, MonthRecord, ImportedPortfolio } from '../store/finance.store';
import { formatFullMonthDate } from '../utils/date-format.util';
import {
  CsvImportOptions,
  ImportValidationResult,
  PortfolioImportService,
} from './portfolio-import.service';

@Injectable({
  providedIn: 'root',
})
export class FinancePersistenceService {
  private readonly STORAGE_KEY = 'marble_finance_multi_data';
  private readonly CHANGELOG_KEY = 'marble_changelog';
  private readonly MAX_CHANGELOG_BYTES = 512 * 1024;
  private importService = inject(PortfolioImportService);

  saveMainState(state: unknown): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.warn('Failed to persist main state to localStorage', e);
      }
    }
  }

  saveChangelog(changelog: ChangelogEntry[]): void {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        let entries = changelog;
        let serialized = JSON.stringify(entries);
        while (entries.length > 0 && serialized.length > this.MAX_CHANGELOG_BYTES) {
          entries = entries.slice(1);
          serialized = JSON.stringify(entries);
        }
        window.sessionStorage.setItem(this.CHANGELOG_KEY, serialized);
      } catch (e) {
        console.warn('Failed to persist changelog to sessionStorage', e);
      }
    }
  }

  isValidImportedPortfolio(data: unknown): data is ImportedPortfolio {
    return this.importService.collectJsonSchemaErrors(data).length === 0;
  }

  loadMainState(): unknown | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = window.localStorage.getItem(this.STORAGE_KEY);
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      if (!this.isValidImportedPortfolio(parsed)) {
        console.warn('Saved local state fails validation check. Ignoring state.');
        return null;
      }
      if (parsed.months) {
        parsed.months = parsed.months.map((m: MonthRecord) => ({
          ...m,
          date: formatFullMonthDate(m.date),
          assetCategories: m.assetCategories.filter(
            (cat) => cat.assets.reduce((sum, a) => sum + a.val, 0) > 0,
          ),
        }));
      }
      return parsed;
    } catch (e) {
      console.error('Failed to parse saved state', e);
      return null;
    }
  }

  loadChangelog(): ChangelogEntry[] {
    if (typeof window === 'undefined' || !window.sessionStorage) return [];
    const saved = window.sessionStorage.getItem(this.CHANGELOG_KEY);
    if (!saved) return [];
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse changelog', e);
      return [];
    }
  }

  sanitizeMonths(months: MonthRecord[]): MonthRecord[] {
    return months.map((month) => ({
      ...month,
      actionItems: month.actionItems.filter((item) => item.label.trim() !== ''),
      assetCategories: month.assetCategories.map((cat) => ({
        ...cat,
        assets: cat.assets.map(({ note, ...rest }) =>
          note != null && note !== '' ? { ...rest, note } : rest,
        ),
      })),
    }));
  }

  unloadData(): void {
    if (typeof window !== 'undefined') {
      if (window.localStorage) window.localStorage.removeItem(this.STORAGE_KEY);
      if (window.sessionStorage) window.sessionStorage.removeItem(this.CHANGELOG_KEY);
    }
  }

  formatExportDatePrefix(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  exportData(data: unknown): void {
    if (typeof window === 'undefined') return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.formatExportDatePrefix()}-marble-finances-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async importPortfolioWithReport(
    file: File,
    options?: Partial<CsvImportOptions>,
  ): Promise<{ result: ImportValidationResult; rawText: string }> {
    const rawText = await file.text();
    const result = this.importService.validateAuto(rawText, file.name, options);
    return { result, rawText };
  }

  async importData(file: File): Promise<unknown> {
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      if (!this.isValidImportedPortfolio(parsed)) {
        console.warn('Imported file fails validation check.');
        return null;
      }
      return parsed;
    } catch (e) {
      console.error('Failed to parse import file', e);
      return null;
    }
  }
}
