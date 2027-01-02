// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { AddAssetModalComponent } from './add-asset-modal.component';

describe('AddAssetModalComponent', () => {
  let fixture: ComponentFixture<AddAssetModalComponent>;
  let component: AddAssetModalComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      isAddModalOpen: signal(true),
      addModalType: signal<'asset' | 'breakdown' | 'flow-expense' | 'flow-savings'>('asset'),
      addModalMode: signal<'palette' | 'custom'>('palette'),
      activeModalMonthIndex: signal(0),
      months: signal([
        createMonthRecord({
          id: 'm_1',
          date: 'January 2026',
          netMonthly: '10',
          flow: [
            {
              id: 'f_1',
              label: 'Rent',
              val: 4,
              color: 'bg-flow-orange',
              type: 'fixed',
              parentCategory: 'expense',
            },
          ],
        }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [AddAssetModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddAssetModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should submit asset creation through the semantic form element', () => {
    component.itemModel.set({ name: 'Brokerage', amount: 15, customFlowCategory: '' });
    fixture.detectChanges();

    const formEl = fixture.debugElement.query(By.css('form'));
    expect(formEl).not.toBeNull();
    expect(formEl.nativeElement.getAttribute('toolname')).toBe('add_portfolio_item');

    formEl.triggerEventHandler('submit', new Event('submit'));
    expect(mockStore.confirmAddAsset).toHaveBeenCalledWith('Brokerage', 15);
  });

  it('should populate remaining flow budget when clicking Use Remaining', () => {
    mockStore.addModalType.set('flow-expense');
    fixture.detectChanges();

    expect(component.flowBudget().remaining).toBe(6);
    component.useRemainingFlowBudget();
    expect(component.assetAmount()).toBe(6);
  });

  it('should not invoke confirmAddAsset on global window Enter keydown', () => {
    component.itemModel.set({ name: 'Cash', amount: 5, customFlowCategory: '' });
    fixture.detectChanges();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mockStore.confirmAddAsset).not.toHaveBeenCalled();
  });
});
