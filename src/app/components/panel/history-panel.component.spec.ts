// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipService } from '../../services/tooltip.service';
import { ChangelogEntry, FinanceStore } from '../../store/finance.store';
import { HistoryPanelComponent } from './history-panel.component';

describe('HistoryPanelComponent', () => {
  let fixture: ComponentFixture<HistoryPanelComponent>;
  let mockStore: {
    isHistoryOpen: ReturnType<typeof signal<boolean>>;
    changelogInverse: ReturnType<typeof signal<ChangelogEntry[]>>;
    promptRevert: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockStore = {
      isHistoryOpen: signal(true),
      changelogInverse: signal<ChangelogEntry[]>([]),
      promptRevert: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [HistoryPanelComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: { show: vi.fn(), hide: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HistoryPanelComponent);
    fixture.detectChanges();
  });

  it('should render empty state when changelog is empty', () => {
    expect(fixture.nativeElement.textContent).toContain('No Changes Yet');
  });

  it('should render changelog entries and trigger promptRevert on revert click', () => {
    const entry: ChangelogEntry = {
      id: 'c_1',
      label: 'Updated Rent',
      details: 'Changed from 1500 to 1600',
      timestamp: Date.now(),
      months: [],
      multiplier: 1000,
      customColors: [],
    };
    mockStore.changelogInverse.set([entry]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Updated Rent');
    expect(fixture.nativeElement.textContent).toContain('Changed from 1500 to 1600');

    const revertBtn = fixture.debugElement.query(
      By.css('button[aria-label="Revert to this version"]'),
    );
    expect(revertBtn).not.toBeNull();
    revertBtn.nativeElement.click();
    expect(mockStore.promptRevert).toHaveBeenCalledWith(entry);
  });
});
