import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PortfolioImportService, SAMPLE_MARBLES_CSV } from './portfolio-import.service';

describe('PortfolioImportService', () => {
  let service: PortfolioImportService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PortfolioImportService],
    });
    service = TestBed.inject(PortfolioImportService);
  });

  it('should parse and validate the sample Marbles CSV cleanly', () => {
    const result = service.validateAndParseCsv(SAMPLE_MARBLES_CSV);
    expect(result.valid).toBe(true);
    expect(result.format).toBe('csv');
    expect(result.errors).toEqual([]);
    expect(result.summary).toEqual({
      monthCount: 1,
      assetCount: 2,
      flowCount: 3,
    });
    expect(result.portfolio?.months[0].date).toBe('January 2026');
    expect(result.portfolio?.months[0].assetCategories.length).toBe(2);
    expect(result.portfolio?.months[0].flow.length).toBe(3);
  });

  it('should support quoted commas, short month names, and USD conversion', () => {
    const csv = [
      'month,section,category,item,amount,note,type',
      'Feb 2026,asset,Cash,"Checking, Joint","$5,500","Main, active",',
      'Jan 2026,savings,general,Bonus,2000,,Income',
    ].join('\n');

    const result = service.validateAndParseCsv(csv, {
      amountUnit: 'usd',
      marbleMultiplier: 1000,
    });

    expect(result.valid).toBe(true);
    expect(result.warnings.length).toBe(1);
    expect(result.portfolio?.months.map((m) => m.date)).toEqual(['January 2026', 'February 2026']);
    const feb = result.portfolio!.months[1];
    expect(feb.assetCategories[0].assets[0].label).toBe('Checking, Joint');
    expect(feb.assetCategories[0].assets[0].val).toBe(5.5);
    expect(feb.assetCategories[0].assets[0].note).toBe('Main, active');
  });

  it('should report explainable errors for missing headers, invalid section, month, and amount', () => {
    const missingHeader = service.validateAndParseCsv('month,category,item\nJan 2026,Cash,Bank');
    expect(missingHeader.valid).toBe(false);
    expect(missingHeader.errors[0].field).toBe('header');
    expect(missingHeader.errors[0].message).toContain('section');
    expect(missingHeader.errors[0].message).toContain('amount');

    const invalidRows = [
      'month,section,category,item,amount,note,type',
      '2026-01,expenses,fixed,Rent,abc,,',
      'January 2026,asset,Cash,Checking,10',
    ].join('\n');

    const result = service.validateAndParseCsv(invalidRows);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.line === 2 && e.field === 'month')).toBe(true);
    expect(
      result.errors.some(
        (e) =>
          e.line === 2 &&
          e.field === 'section' &&
          e.suggestion.includes('singular "expense"'),
      ),
    ).toBe(true);
    expect(result.errors.some((e) => e.line === 2 && e.field === 'amount')).toBe(true);
    expect(result.errors.some((e) => e.line === 3 && e.field === 'row')).toBe(true);
  });

  it('should provide field-level explainability for invalid JSON imports', () => {
    const badSyntax = service.validatePortfolioJson('{ invalid json');
    expect(badSyntax.valid).toBe(false);
    expect(badSyntax.errors[0].field).toBe('syntax');

    const badSchema = service.validatePortfolioJson(
      JSON.stringify({
        months: [
          {
            id: 'm1',
            date: 'January 2026',
            grossAnnual: '100',
            netAnnual: '80',
            netMonthly: '6',
            flow: [
              {
                id: 'f1',
                label: 'Salary',
                val: 5,
                color: 'bg-flow-blue',
                type: 'Income',
                parentCategory: 'income',
              },
            ],
            assetCategories: [],
            actionItems: [],
          },
        ],
      }),
    );

    expect(badSchema.valid).toBe(false);
    expect(badSchema.errors[0].field).toBe('months[0].flow[0].parentCategory');
    expect(badSchema.errors[0].suggestion).toContain('"expense" or "savings"');
  });

  it('should handle UTF-8 BOM, CRLF line endings, and reject negative amounts', () => {
    const crlfWithBom = '\uFEFFmonth,section,category,item,amount,note,type\r\nJanuary 2026,asset,Cash,Checking,10,,\r\n';
    const valid = service.validateAndParseCsv(crlfWithBom);
    expect(valid.valid).toBe(true);
    expect(valid.portfolio?.months[0].date).toBe('January 2026');

    const negativeCsv = 'month,section,category,item,amount,note,type\nJanuary 2026,asset,Cash,Checking,-5,,';
    const invalid = service.validateAndParseCsv(negativeCsv);
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.field === 'amount')).toBe(true);
  });
});
