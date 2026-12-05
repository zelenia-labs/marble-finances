// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { ActionItemsComponent } from './action-items.component';

describe('ActionItemsComponent', () => {
  let fixture: ComponentFixture<ActionItemsComponent>;
  let component: ActionItemsComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      months: signal([
        createMonthRecord({
          id: 'm1',
          actionItems: [
            { id: 't1', label: 'Done task', completed: true },
            { id: 't2', label: 'Pending task', completed: false },
          ],
        }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [ActionItemsComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ActionItemsComponent);
    fixture.componentRef.setInput('monthIndex', 0);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should split incomplete and completed action items and support add/delete', () => {
    const sorted = component.sortedActionItems();
    expect(sorted.incomplete.map((i) => i.id)).toEqual(['t2']);
    expect(sorted.completed.map((i) => i.id)).toEqual(['t1']);

    const addBtn = fixture.debugElement.query(By.css('button[aria-label="Add action item"]'));
    addBtn.nativeElement.click();
    expect(mockStore.addActionItem).toHaveBeenCalledWith(0);

    component.openMenu({ stopPropagation: () => undefined, offsetX: 30 } as unknown as MouseEvent, 't2');
    expect(component.menuItemId()).toBe('t2');
    component.deleteItem();
    expect(mockStore.deleteActionItem).toHaveBeenCalledWith(0, 't2');
    expect(component.menuItemId()).toBeNull();
  });
});
