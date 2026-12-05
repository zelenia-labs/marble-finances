// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { SettingsModalComponent } from './settings-modal.component';

describe('SettingsModalComponent', () => {
  let fixture: ComponentFixture<SettingsModalComponent>;
  let component: SettingsModalComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      isSettingsOpen: signal(true),
      marbleMultiplier: signal(1000),
    });

    await TestBed.configureTestingModule({
      imports: [SettingsModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should display current marble value and update multiplier on valid input', () => {
    const input = fixture.debugElement.query(By.css('#marbleValueInput'));
    expect(input).not.toBeNull();
    expect(component.getMarbleValue()).toBe(1000);

    component.onMarbleInput({ target: { value: '2500' } } as unknown as Event);
    expect(mockStore.setMarbleMultiplier).toHaveBeenCalledWith(2500);
  });

  it('should clamp non-positive values to 1 and close on Done button click', () => {
    component.onMarbleInput({ target: { value: '0' } } as unknown as Event);
    expect(mockStore.setMarbleMultiplier).toHaveBeenLastCalledWith(1);
    component.onMarbleInput({ target: { value: '-100' } } as unknown as Event);
    expect(mockStore.setMarbleMultiplier).toHaveBeenLastCalledWith(1);

    const updateBtn = fixture.debugElement
      .queryAll(By.css('button'))
      .find((b) => b.nativeElement.textContent.trim() === 'Update');
    updateBtn!.nativeElement.click();
    expect(mockStore.setSettingsOpen).toHaveBeenCalledWith(false);
  });
});
