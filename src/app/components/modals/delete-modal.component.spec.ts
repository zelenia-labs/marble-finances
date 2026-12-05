// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { DeleteModalComponent } from './delete-modal.component';

describe('DeleteModalComponent', () => {
  let fixture: ComponentFixture<DeleteModalComponent>;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      isDeleteModalOpen: signal(true),
      deleteTarget: signal({
        type: 'subasset',
        label: 'Checking',
        monthIndex: 0,
        index: 0,
        subIndex: 0,
      }),
    });

    await TestBed.configureTestingModule({
      imports: [DeleteModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteModalComponent);
    fixture.detectChanges();
  });

  it('should call closeDeleteModal on Cancel and executeDelete on Delete click', () => {
    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const cancelBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Cancel');
    const deleteBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Delete');

    cancelBtn!.nativeElement.click();
    expect(mockStore.closeDeleteModal).toHaveBeenCalledTimes(1);

    deleteBtn!.nativeElement.click();
    expect(mockStore.executeDelete).toHaveBeenCalledTimes(1);
  });

  it('should trigger executeDelete on Enter key only when modal is open', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mockStore.executeDelete).toHaveBeenCalledTimes(1);

    mockStore.isDeleteModalOpen.set(false);
    fixture.detectChanges();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mockStore.executeDelete).toHaveBeenCalledTimes(1);
  });
});
