// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceStore } from '../../store/finance.store';
import { ImportGuideModalComponent } from './import-guide-modal.component';

describe('ImportGuideModalComponent', () => {
  let fixture: ComponentFixture<ImportGuideModalComponent>;
  let component: ImportGuideModalComponent;
  let mockStore: {
    isImportModalOpen: ReturnType<typeof signal<boolean>>;
    importModalTab: ReturnType<typeof signal<'guide' | 'validator'>>;
    importInitialText: ReturnType<typeof signal<string>>;
    importInitialFileName: ReturnType<typeof signal<string>>;
    marbleMultiplier: ReturnType<typeof signal<number>>;
    importValidatedPortfolio: ReturnType<typeof vi.fn>;
    closeImportModal: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockStore = {
      isImportModalOpen: signal(true),
      importModalTab: signal<'guide' | 'validator'>('guide'),
      importInitialText: signal(''),
      importInitialFileName: signal(''),
      marbleMultiplier: signal(1000),
      importValidatedPortfolio: vi.fn(),
      closeImportModal: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ImportGuideModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportGuideModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render conversion guide tab and load sample CSV into validator', () => {
    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const trySampleBtn = buttons.find((b) =>
      b.nativeElement.textContent.includes('Try Sample in Validator'),
    );
    expect(trySampleBtn).toBeDefined();

    trySampleBtn!.nativeElement.click();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('validator');
    const statusBox = fixture.debugElement.query(By.css('[role="status"]'));
    expect(statusBox.nativeElement.textContent).toContain('Valid CSV portfolio ready to import');

    const importBtn = fixture.debugElement
      .queryAll(By.css('button'))
      .find((b) => b.nativeElement.textContent.trim() === 'Import Portfolio');
    expect(importBtn).toBeDefined();
    importBtn!.nativeElement.click();
    expect(mockStore.importValidatedPortfolio).toHaveBeenCalledTimes(1);
  });

  it('should display explainable validation errors for invalid CSV input', () => {
    component.selectTab('validator');
    component.rawInput.set('month,section,category,item,amount\nBadDate,invalid,Cash,Bank,nope');
    component.runValidation();
    fixture.detectChanges();

    const alertBox = fixture.debugElement.query(By.css('[role="alert"]'));
    expect(alertBox).toBeTruthy();
    expect(alertBox.nativeElement.textContent).toContain('Row 2');
    expect(alertBox.nativeElement.textContent).toContain('How to fix:');
  });
});
