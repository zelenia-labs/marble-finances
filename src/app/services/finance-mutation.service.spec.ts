import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { MonthRecord } from '../store/finance.store';
import { FinanceMutationService } from './finance-mutation.service';

describe('FinanceMutationService', () => {
  let service: FinanceMutationService;
  let months: MonthRecord[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FinanceMutationService],
    });
    service = TestBed.inject(FinanceMutationService);
    months = [
      {
        id: 'jan_2026',
        date: 'January 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [
          {
            id: 'f1',
            label: 'Rent',
            val: 2,
            color: 'bg-flow-orange',
            type: 'fixed',
            parentCategory: 'expense',
          },
        ],
        assetCategories: [
          {
            id: 'c1',
            label: 'Cash',
            color: 'bg-asset-blue',
            assets: [{ id: 'a1', label: 'Checking', val: 10 }],
          },
        ],
        actionItems: [{ id: 't1', label: 'Rebalance', completed: false }],
      },
      {
        id: 'feb_2026',
        date: 'February 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [
          {
            id: 'f1',
            label: 'Rent',
            val: 2,
            color: 'bg-flow-orange',
            type: 'fixed',
            parentCategory: 'expense',
          },
        ],
        assetCategories: [
          {
            id: 'c1',
            label: 'Cash',
            color: 'bg-asset-blue',
            assets: [{ id: 'a1', label: 'Checking', val: 10 }],
          },
        ],
        actionItems: [{ id: 't1', label: 'Rebalance', completed: false }],
      },
    ];
  });

  it('should apply asset and flow mutations directly and via cascade by ID', () => {
    service.applyMutation(months, 0, {
      type: 'assetAmount',
      monthIdx: 0,
      idx: 0,
      subIdx: 0,
      targetId: 'a1',
      parentId: 'c1',
      value: 18,
    });
    service.applyMutation(
      months,
      1,
      {
        type: 'assetAmount',
        monthIdx: 0,
        idx: 0,
        subIdx: 0,
        targetId: 'a1',
        parentId: 'c1',
        value: 18,
      },
      true,
    );

    expect(months[0].assetCategories[0].assets[0].val).toBe(18);
    expect(months[1].assetCategories[0].assets[0].val).toBe(18);

    service.applyMutation(months, 0, {
      type: 'flowAmount',
      monthIdx: 0,
      idx: 0,
      targetId: 'f1',
      value: '3.5',
    });
    expect(months[0].flow[0].val).toBe(3.5);
  });

  it('should handle adding, renaming, noting, toggling, and deleting items', () => {
    service.applyMutation(months, 0, {
      type: 'assetNote',
      monthIdx: 0,
      idx: 0,
      subIdx: 0,
      parentId: 'c1',
      targetId: 'a1',
      value: 'Emergency fund',
    });
    expect(months[0].assetCategories[0].assets[0].note).toBe('Emergency fund');

    service.applyMutation(months, 0, {
      type: 'toggleActionItem',
      monthIdx: 0,
      idx: 0,
      targetId: 't1',
      value: true,
    });
    expect(months[0].actionItems[0].completed).toBe(true);

    service.applyMutation(months, 0, {
      type: 'deleteFlow',
      monthIdx: 0,
      idx: 0,
      targetId: 'f1',
      value: null,
    });
    expect(months[0].flow.length).toBe(0);
  });

  it('should duplicate a month chronologically and retain only incomplete action items', () => {
    months[1].actionItems.push({ id: 't2', label: 'Done task', completed: true });
    const next = service.duplicateMonth(months, 1);

    expect(next.length).toBe(3);
    expect(next[2].date).toBe('March 2026');
    expect(next[2].actionItems.map((i) => i.id)).toEqual(['t1']);
  });

  it('should clamp flowAmount and addFlow mutations to stay within Net Monthly Income', () => {
    service.applyMutation(months, 0, {
      type: 'flowAmount',
      monthIdx: 0,
      idx: 0,
      targetId: 'f1',
      value: 10,
    });
    expect(months[0].flow[0].val).toBe(6);

    // Reduce f1 to 4, then add a flow item requesting 5 (only 2 remaining out of 6)
    service.applyMutation(months, 0, {
      type: 'flowAmount',
      monthIdx: 0,
      idx: 0,
      targetId: 'f1',
      value: 4,
    });
    service.applyMutation(months, 0, {
      type: 'addFlow',
      monthIdx: 0,
      idx: 0,
      value: {
        id: 'f2',
        label: 'Savings',
        val: 5,
        color: 'bg-assetBlue',
        type: 'general',
        parentCategory: 'savings',
      },
    });
    expect(months[0].flow[1].val).toBe(2);
  });
});
