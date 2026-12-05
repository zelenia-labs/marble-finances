import { Injectable } from '@angular/core';
import {
  AssetCategory,
  CashFlowItem,
  ImportedPortfolio,
  MonthRecord,
} from '../store/finance.store';

export interface ImportValidationIssue {
  line?: number;
  field: string;
  message: string;
  suggestion: string;
}

export interface ImportSummary {
  monthCount: number;
  assetCount: number;
  flowCount: number;
}

export interface ImportValidationResult {
  valid: boolean;
  format: 'csv' | 'json';
  portfolio: ImportedPortfolio | null;
  errors: ImportValidationIssue[];
  warnings: ImportValidationIssue[];
  summary?: ImportSummary;
}

export interface CsvImportOptions {
  amountUnit: 'marbles' | 'usd';
  marbleMultiplier: number;
}

export const SAMPLE_MARBLES_CSV = `month,section,category,item,amount,note,type
January 2026,asset,Cash,Checking Account,5.5,Primary checking,
January 2026,asset,Investments,Index Fund ETF,28,Long-term portfolio,
January 2026,expense,fixed,Mortgage,2.99,,Housing
January 2026,expense,flexible,Dining,0.45,,Flex
January 2026,savings,general,Salary,8.67,,Income`;

export const AI_CONVERSION_PROMPT = `Convert my financial data (CSV, Excel, text, or SQL export) into the Marbles CSV format with these exact columns:
month,section,category,item,amount,note,type

Rules:
1. month: "Month YYYY" (e.g., "January 2026").
2. section: must be one of "asset", "expense", or "savings".
3. category: asset group name for assets (e.g., "Cash", "Investments", "Retirement"), "fixed" or "flexible" for expenses, and "general" for savings.
4. item: specific account or flow item name.
5. amount: positive numeric value in marble units (default 1 marble = $1,000, so $5,500 = 5.5), or provide plain USD numbers if importing with the USD toggle enabled.
6. note: optional short note for assets (leave blank otherwise).
7. type: optional subtype for expenses/savings (e.g., Housing, Food, Income).
8. Wrap any value containing commas in double quotes. Output CSV only.`;

const MONTH_NAME_MAP: Record<string, string> = {
  jan: 'January',
  january: 'January',
  feb: 'February',
  february: 'February',
  mar: 'March',
  march: 'March',
  apr: 'April',
  april: 'April',
  may: 'May',
  jun: 'June',
  june: 'June',
  jul: 'July',
  july: 'July',
  aug: 'August',
  august: 'August',
  sep: 'September',
  sept: 'September',
  september: 'September',
  oct: 'October',
  october: 'October',
  nov: 'November',
  november: 'November',
  dec: 'December',
  december: 'December',
};

const ASSET_CATEGORY_COLORS: Record<string, string> = {
  cash: 'bg-asset-blue',
  investments: 'bg-asset-green',
  retirement: 'bg-asset-purple',
  company: 'bg-asset-cyan',
  business: 'bg-asset-cyan',
  tangible: 'bg-asset-orange',
};

const REQUIRED_CSV_HEADERS = ['month', 'section', 'category', 'item', 'amount'] as const;

interface ParsedCsvLine {
  lineNumber: number;
  cells: string[];
}

@Injectable({
  providedIn: 'root',
})
export class PortfolioImportService {
  validateAuto(
    rawText: string,
    fileName?: string,
    options?: Partial<CsvImportOptions>,
  ): ImportValidationResult {
    const trimmed = rawText.trim();
    const lowerName = (fileName || '').toLowerCase();
    const looksLikeJson =
      lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');

    if (looksLikeJson && !lowerName.endsWith('.csv')) {
      return this.validatePortfolioJson(rawText);
    }
    return this.validateAndParseCsv(rawText, options);
  }

  validatePortfolioJson(rawText: string): ImportValidationResult {
    const trimmed = rawText.trim();
    if (!trimmed) {
      return {
        valid: false,
        format: 'json',
        portfolio: null,
        errors: [
          {
            field: 'file',
            message: 'JSON input is empty.',
            suggestion: 'Upload a Marble Finances .json backup or paste valid JSON content.',
          },
        ],
        warnings: [],
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Invalid JSON syntax';
      return {
        valid: false,
        format: 'json',
        portfolio: null,
        errors: [
          {
            field: 'syntax',
            message: `Could not parse JSON: ${detail}`,
            suggestion:
              'Ensure the file is valid JSON without trailing commas or unquoted property names.',
          },
        ],
        warnings: [],
      };
    }

    const errors = this.collectJsonSchemaErrors(parsed);
    if (errors.length > 0) {
      return {
        valid: false,
        format: 'json',
        portfolio: null,
        errors,
        warnings: [],
      };
    }

    const portfolio = parsed as ImportedPortfolio;
    return {
      valid: true,
      format: 'json',
      portfolio,
      errors: [],
      warnings: [],
      summary: this.buildSummary(portfolio),
    };
  }

  collectJsonSchemaErrors(data: unknown): ImportValidationIssue[] {
    const errors: ImportValidationIssue[] = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      errors.push({
        field: 'root',
        message: 'Portfolio root must be a JSON object.',
        suggestion: 'Wrap your portfolio inside { "months": [ ... ] }.',
      });
      return errors;
    }

    const d = data as Partial<ImportedPortfolio>;
    if (!Array.isArray(d.months)) {
      errors.push({
        field: 'months',
        message: 'Missing or invalid "months" array.',
        suggestion: 'Add a "months": [] array containing your monthly portfolio records.',
      });
      return errors;
    }

    d.months.forEach((m, mIdx) => {
      const prefix = `months[${mIdx}]`;
      if (!m || typeof m !== 'object') {
        errors.push({
          field: prefix,
          message: 'Month entry must be an object.',
          suggestion: 'Provide an object with id, date, flow, assetCategories, and actionItems.',
        });
        return;
      }

      this.requireString(m.id, `${prefix}.id`, errors);
      this.requireString(m.date, `${prefix}.date`, errors, 'Use "Month YYYY", e.g. "January 2026".');
      this.requireString(m.grossAnnual, `${prefix}.grossAnnual`, errors, 'Use a string like "92".');
      this.requireString(m.netAnnual, `${prefix}.netAnnual`, errors, 'Use a string like "68".');
      this.requireString(m.netMonthly, `${prefix}.netMonthly`, errors, 'Use a string like "5.6".');

      if (!Array.isArray(m.flow)) {
        errors.push({
          field: `${prefix}.flow`,
          message: 'Expected "flow" to be an array.',
          suggestion: 'Set "flow": [] if this month has no cash flow items.',
        });
      } else {
        m.flow.forEach((f, fIdx) => {
          const fPrefix = `${prefix}.flow[${fIdx}]`;
          if (!f || typeof f !== 'object') {
            errors.push({
              field: fPrefix,
              message: 'Flow item must be an object.',
              suggestion: 'Provide { id, label, val, color, type, parentCategory }.',
            });
            return;
          }
          this.requireString(f.id, `${fPrefix}.id`, errors);
          this.requireString(f.label, `${fPrefix}.label`, errors);
          if (typeof f.val !== 'number' || Number.isNaN(f.val)) {
            errors.push({
              field: `${fPrefix}.val`,
              message: `Expected numeric "val", received ${typeof f.val}.`,
              suggestion: 'Replace with a finite number (e.g., 2.99).',
            });
          }
          this.requireString(f.color, `${fPrefix}.color`, errors);
          this.requireString(f.type, `${fPrefix}.type`, errors);
          if (f.parentCategory !== 'expense' && f.parentCategory !== 'savings') {
            errors.push({
              field: `${fPrefix}.parentCategory`,
              message: `Invalid parentCategory "${String(f.parentCategory)}".`,
              suggestion: 'Set parentCategory to either "expense" or "savings".',
            });
          }
        });
      }

      if (!Array.isArray(m.assetCategories)) {
        errors.push({
          field: `${prefix}.assetCategories`,
          message: 'Expected "assetCategories" to be an array.',
          suggestion: 'Set "assetCategories": [] if this month has no asset categories.',
        });
      } else {
        m.assetCategories.forEach((cat, cIdx) => {
          const cPrefix = `${prefix}.assetCategories[${cIdx}]`;
          if (!cat || typeof cat !== 'object') {
            errors.push({
              field: cPrefix,
              message: 'Asset category must be an object.',
              suggestion: 'Provide { id, label, color, assets }.',
            });
            return;
          }
          this.requireString(cat.id, `${cPrefix}.id`, errors);
          this.requireString(cat.label, `${cPrefix}.label`, errors);
          this.requireString(cat.color, `${cPrefix}.color`, errors);
          if (!Array.isArray(cat.assets)) {
            errors.push({
              field: `${cPrefix}.assets`,
              message: 'Expected "assets" to be an array.',
              suggestion: 'Set "assets": [] or list asset objects.',
            });
          } else {
            cat.assets.forEach((a, aIdx) => {
              const aPrefix = `${cPrefix}.assets[${aIdx}]`;
              if (!a || typeof a !== 'object') {
                errors.push({
                  field: aPrefix,
                  message: 'Asset item must be an object.',
                  suggestion: 'Provide { id, label, val }.',
                });
                return;
              }
              this.requireString(a.id, `${aPrefix}.id`, errors);
              this.requireString(a.label, `${aPrefix}.label`, errors);
              if (typeof a.val !== 'number' || Number.isNaN(a.val)) {
                errors.push({
                  field: `${aPrefix}.val`,
                  message: `Expected numeric "val", received ${typeof a.val}.`,
                  suggestion: 'Replace with a finite number.',
                });
              }
              if (a.note !== undefined && a.note !== null && typeof a.note !== 'string') {
                errors.push({
                  field: `${aPrefix}.note`,
                  message: 'Optional "note" must be a string or null.',
                  suggestion: 'Convert note to a string or omit the field.',
                });
              }
            });
          }
        });
      }

      if (!Array.isArray(m.actionItems)) {
        errors.push({
          field: `${prefix}.actionItems`,
          message: 'Expected "actionItems" to be an array.',
          suggestion: 'Set "actionItems": [] if this month has no tasks.',
        });
      } else {
        m.actionItems.forEach((item, tIdx) => {
          const tPrefix = `${prefix}.actionItems[${tIdx}]`;
          if (!item || typeof item !== 'object') {
            errors.push({
              field: tPrefix,
              message: 'Action item must be an object.',
              suggestion: 'Provide { id, label, completed }.',
            });
            return;
          }
          this.requireString(item.id, `${tPrefix}.id`, errors);
          this.requireString(item.label, `${tPrefix}.label`, errors);
          if (typeof item.completed !== 'boolean') {
            errors.push({
              field: `${tPrefix}.completed`,
              message: 'Expected boolean "completed" field.',
              suggestion: 'Set "completed" to true or false.',
            });
          }
        });
      }
    });

    if (
      d.marbleMultiplier !== undefined &&
      (typeof d.marbleMultiplier !== 'number' || Number.isNaN(d.marbleMultiplier))
    ) {
      errors.push({
        field: 'marbleMultiplier',
        message: 'Invalid "marbleMultiplier" value.',
        suggestion: 'Provide a positive number such as 1000.',
      });
    }

    if (d.customColors !== undefined) {
      if (!Array.isArray(d.customColors) || d.customColors.some((c) => typeof c !== 'string')) {
        errors.push({
          field: 'customColors',
          message: 'Expected "customColors" to be an array of strings.',
          suggestion: 'Use hex color strings such as ["#82C4C3"] or omit customColors.',
        });
      }
    }

    return errors;
  }

  validateAndParseCsv(
    rawText: string,
    options?: Partial<CsvImportOptions>,
  ): ImportValidationResult {
    const amountUnit = options?.amountUnit ?? 'marbles';
    const marbleMultiplier =
      options?.marbleMultiplier && options.marbleMultiplier > 0 ? options.marbleMultiplier : 1000;

    const cleaned = rawText.replace(/^\uFEFF/, '');
    if (!cleaned.trim()) {
      return {
        valid: false,
        format: 'csv',
        portfolio: null,
        errors: [
          {
            line: 1,
            field: 'file',
            message: 'CSV content is empty.',
            suggestion: 'Upload a .csv file or paste rows matching: month,section,category,item,amount,note,type',
          },
        ],
        warnings: [],
      };
    }

    const parsedLines = this.parseCsvLines(cleaned);
    if (parsedLines.length === 0) {
      return {
        valid: false,
        format: 'csv',
        portfolio: null,
        errors: [
          {
            line: 1,
            field: 'file',
            message: 'No CSV rows were found.',
            suggestion: 'Add a header row followed by at least one data row.',
          },
        ],
        warnings: [],
      };
    }

    const headerRow = parsedLines[0];
    const headers = headerRow.cells.map((h) => h.trim().toLowerCase());
    const errors: ImportValidationIssue[] = [];
    const warnings: ImportValidationIssue[] = [];

    const missingHeaders = REQUIRED_CSV_HEADERS.filter((req) => !headers.includes(req));
    if (missingHeaders.length > 0) {
      errors.push({
        line: headerRow.lineNumber,
        field: 'header',
        message: `Missing required CSV column(s): ${missingHeaders.join(', ')}.`,
        suggestion: 'Include header columns: month,section,category,item,amount,note,type',
      });
      return {
        valid: false,
        format: 'csv',
        portfolio: null,
        errors,
        warnings,
      };
    }

    if (parsedLines.length === 1) {
      errors.push({
        line: 2,
        field: 'rows',
        message: 'Header row found, but there are no data rows to import.',
        suggestion: 'Add at least one row below the header (e.g. January 2026,asset,Cash,Checking,5.5,,).',
      });
      return {
        valid: false,
        format: 'csv',
        portfolio: null,
        errors,
        warnings,
      };
    }

    const colIdx = {
      month: headers.indexOf('month'),
      section: headers.indexOf('section'),
      category: headers.indexOf('category'),
      item: headers.indexOf('item'),
      amount: headers.indexOf('amount'),
      note: headers.indexOf('note'),
      type: headers.indexOf('type'),
    };

    const monthMap = new Map<string, MonthRecord>();
    let currencyStrippedWarned = false;

    for (let i = 1; i < parsedLines.length; i++) {
      const { lineNumber, cells } = parsedLines[i];
      if (cells.length !== headers.length) {
        errors.push({
          line: lineNumber,
          field: 'row',
          message: `Expected ${headers.length} columns, found ${cells.length}.`,
          suggestion:
            'Check for unquoted commas inside text values or missing trailing commas for optional columns.',
        });
        continue;
      }

      const rawMonth = cells[colIdx.month].trim();
      const normalizedMonth = this.normalizeMonthDate(rawMonth);
      if (!normalizedMonth) {
        errors.push({
          line: lineNumber,
          field: 'month',
          message: `Invalid or empty month "${rawMonth}".`,
          suggestion: 'Use "Month YYYY" format, such as "January 2026" or "Feb 2026".',
        });
      }

      const rawSection = cells[colIdx.section].trim().toLowerCase();
      if (rawSection !== 'asset' && rawSection !== 'expense' && rawSection !== 'savings') {
        errors.push({
          line: lineNumber,
          field: 'section',
          message: `Invalid section "${cells[colIdx.section].trim()}".`,
          suggestion: this.suggestSectionFix(rawSection),
        });
      }

      const category = cells[colIdx.category].trim();
      if (!category) {
        errors.push({
          line: lineNumber,
          field: 'category',
          message: 'Category cannot be empty.',
          suggestion:
            rawSection === 'asset'
              ? 'Use an asset category like "Cash", "Investments", or "Retirement".'
              : 'Use a flow group like "fixed", "flexible", or "general".',
        });
      }

      const itemLabel = cells[colIdx.item].trim();
      if (!itemLabel) {
        errors.push({
          line: lineNumber,
          field: 'item',
          message: 'Item name cannot be empty.',
          suggestion: 'Provide an item name such as "Checking" or "Mortgage".',
        });
      }

      const rawAmount = cells[colIdx.amount].trim();
      const sanitizedAmount = rawAmount.replace(/[$,\s]/g, '');
      if (rawAmount !== sanitizedAmount && !currencyStrippedWarned && sanitizedAmount !== '') {
        currencyStrippedWarned = true;
        warnings.push({
          line: lineNumber,
          field: 'amount',
          message: `Stripped "$" or "," formatting from amount "${rawAmount}".`,
          suggestion:
            amountUnit === 'marbles'
              ? 'Verify that numbers represent marble units (or switch Amount Unit to USD).'
              : 'USD formatting will be converted cleanly using the active marble multiplier.',
        });
      }

      const parsedNumber = sanitizedAmount === '' ? Number.NaN : Number(sanitizedAmount);
      if (!Number.isFinite(parsedNumber) || parsedNumber < 0) {
        errors.push({
          line: lineNumber,
          field: 'amount',
          message: `Invalid numeric amount "${rawAmount}".`,
          suggestion: 'Provide a non-negative number (e.g. 12.5 or 2500).',
        });
      }

      if (
        !normalizedMonth ||
        (rawSection !== 'asset' && rawSection !== 'expense' && rawSection !== 'savings') ||
        !category ||
        !itemLabel ||
        !Number.isFinite(parsedNumber) ||
        parsedNumber < 0
      ) {
        continue;
      }

      const marbleVal = amountUnit === 'usd' ? parsedNumber / marbleMultiplier : parsedNumber;
      const monthKey = normalizedMonth.toLowerCase();
      let monthRecord = monthMap.get(monthKey);
      if (!monthRecord) {
        monthRecord = {
          id: `${normalizedMonth.replace(/\s+/g, '_')}_${monthMap.size + 1}`,
          date: normalizedMonth,
          grossAnnual: '0',
          netAnnual: '0',
          netMonthly: '0',
          flow: [],
          assetCategories: [],
          actionItems: [],
        };
        monthMap.set(monthKey, monthRecord);
      }

      const note = colIdx.note !== -1 ? cells[colIdx.note].trim() : '';
      const flowType = colIdx.type !== -1 ? cells[colIdx.type].trim() : '';

      if (rawSection === 'asset') {
        let cat = monthRecord.assetCategories.find(
          (c) => c.label.toLowerCase() === category.toLowerCase(),
        );
        if (!cat) {
          cat = {
            id: `cat_${monthMap.size}_${monthRecord.assetCategories.length + 1}`,
            label: category,
            color: this.resolveAssetColor(category),
            assets: [],
          };
          monthRecord.assetCategories.push(cat);
        }
        cat.assets.push({
          id: `asset_${monthMap.size}_${cat.assets.length + 1}_${i}`,
          label: itemLabel,
          val: marbleVal,
          ...(note ? { note } : {}),
        });
      } else {
        const flowItem: CashFlowItem = {
          id: `flow_${monthMap.size}_${monthRecord.flow.length + 1}_${i}`,
          label: itemLabel,
          val: marbleVal,
          color: rawSection === 'expense' ? 'bg-flow-orange' : 'bg-flow-blue',
          type: flowType || category,
          parentCategory: rawSection,
        };
        monthRecord.flow.push(flowItem);
      }
    }

    if (errors.length > 0) {
      return {
        valid: false,
        format: 'csv',
        portfolio: null,
        errors,
        warnings,
      };
    }

    const sortedMonths = Array.from(monthMap.values()).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    const portfolio: ImportedPortfolio = {
      months: sortedMonths,
      marbleMultiplier,
      customColors: [],
    };

    return {
      valid: true,
      format: 'csv',
      portfolio,
      errors: [],
      warnings,
      summary: this.buildSummary(portfolio),
    };
  }

  private parseCsvLines(text: string): ParsedCsvLine[] {
    const rows: ParsedCsvLine[] = [];
    let currentCells: string[] = [];
    let currentCell = '';
    let inQuotes = false;
    let rowStartLine = 1;
    let currentLine = 1;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (ch === '"') {
        if (inQuotes && next === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        currentCells.push(currentCell);
        currentCell = '';
      } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
        if (ch === '\r' && next === '\n') i++;
        currentCells.push(currentCell);
        if (currentCells.some((c) => c.trim() !== '')) {
          rows.push({ lineNumber: rowStartLine, cells: currentCells });
        }
        currentCells = [];
        currentCell = '';
        currentLine++;
        rowStartLine = currentLine;
      } else {
        if (ch === '\n') currentLine++;
        currentCell += ch;
      }
    }

    currentCells.push(currentCell);
    if (currentCells.some((c) => c.trim() !== '')) {
      rows.push({ lineNumber: rowStartLine, cells: currentCells });
    }

    return rows;
  }

  private normalizeMonthDate(raw: string): string | null {
    const parts = raw.trim().split(/\s+/);
    if (parts.length !== 2) return null;
    const [rawMonthName, rawYear] = parts;
    if (!/^\d{4}$/.test(rawYear)) return null;
    const normalizedMonth = MONTH_NAME_MAP[rawMonthName.toLowerCase()];
    if (!normalizedMonth) return null;
    return `${normalizedMonth} ${rawYear}`;
  }

  private suggestSectionFix(rawSection: string): string {
    if (rawSection === 'assets' || rawSection === 'account') {
      return 'Replace with singular "asset".';
    }
    if (rawSection === 'expenses' || rawSection === 'spending') {
      return 'Replace with singular "expense".';
    }
    if (rawSection === 'saving' || rawSection === 'income') {
      return 'Replace with "savings" (used for income & savings flows).';
    }
    return 'Use one of: "asset", "expense", or "savings".';
  }

  private resolveAssetColor(category: string): string {
    return ASSET_CATEGORY_COLORS[category.toLowerCase().trim()] ?? 'bg-asset-teal';
  }

  private requireString(
    value: unknown,
    field: string,
    errors: ImportValidationIssue[],
    suggestion = 'Provide a string value.',
  ) {
    if (typeof value !== 'string') {
      errors.push({
        field,
        message: `Expected string at "${field}", received ${typeof value}.`,
        suggestion,
      });
    }
  }

  private buildSummary(portfolio: ImportedPortfolio): ImportSummary {
    let assetCount = 0;
    let flowCount = 0;
    portfolio.months.forEach((m) => {
      m.assetCategories.forEach((c: AssetCategory) => {
        assetCount += c.assets.length;
      });
      flowCount += m.flow.length;
    });
    return {
      monthCount: portfolio.months.length,
      assetCount,
      flowCount,
    };
  }
}
