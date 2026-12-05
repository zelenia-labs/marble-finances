// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { ForwardModalComponent } from './forward-modal.component';

describe('ForwardModalComponent', () => {
  let fixture: ComponentFixture<ForwardModalComponent>;
  let component: ForwardModalComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      forwardTarget: signal({ type: 'assetAmount', monthIdx: 0, idx: 0, value: 10 }),
    });

    await TestBed.configureTestingModule({
      imports: [ForwardModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForwardModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should execute Just Here and Apply Forward actions on button clicks', () => {
    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const justHereBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Just Here');
    const applyBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Apply Forward');

    expect(justHereBtn).toBeDefined();
    expect(applyBtn).toBeDefined();

    justHereBtn!.nativeElement.click();
    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(undefined, false);

    applyBtn!.nativeElement.click();
    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(undefined, true);
  });

  it('should handle Enter key when open, auto-apply checkbox toggle, and dismiss', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(undefined, true);

    component.toggleAutoApply({ target: { checked: true } } as unknown as Event);
    expect(mockStore.setAutoApplyForward).toHaveBeenCalledWith(true);

    component.close();
    expect(mockStore.cancelForwardUpdate).toHaveBeenCalledTimes(1);
  });
});
