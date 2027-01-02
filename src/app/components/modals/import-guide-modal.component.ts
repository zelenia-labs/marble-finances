import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import {
  AI_CONVERSION_PROMPT,
  ImportValidationResult,
  PortfolioImportService,
  SAMPLE_MARBLES_CSV,
} from '../../services/portfolio-import.service';
import { FinanceStore } from '../../store/finance.store';
import { ModalButton, ModalComponent } from './modal.component';

@Component({
  selector: 'app-import-guide-modal',
  imports: [ModalComponent, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './import-guide-modal.component.html',
  styleUrl: './import-guide-modal.component.css',
})
export class ImportGuideModalComponent {
  store = inject(FinanceStore);
  private importService = inject(PortfolioImportService);
  private destroyRef = inject(DestroyRef);
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;

  activeTab = signal<'guide' | 'validator'>('guide');
  validatorModel = signal({ rawInput: '' });
  validatorForm = form(this.validatorModel);
  rawInput = signal<string>('');
  fileName = signal<string>('');
  amountUnit = signal<'marbles' | 'usd'>('marbles');
  validationResult = signal<ImportValidationResult | null>(null);
  copiedPrompt = signal<boolean>(false);

  sampleCsv = SAMPLE_MARBLES_CSV;
  aiPrompt = AI_CONVERSION_PROMPT;

  modalButtons = computed<ModalButton[]>(() => {
    const result = this.validationResult();
    const canImport = this.activeTab() === 'validator' && result?.valid && result.portfolio;
    if (canImport && result?.portfolio) {
      const portfolio = result.portfolio;
      return [
        { label: 'Close', type: 'secondary', action: () => this.close() },
        {
          label: 'Import Portfolio',
          type: 'slate',
          action: () => this.store.importValidatedPortfolio(portfolio),
        },
      ];
    }
    return [{ label: 'Close', type: 'slate', action: () => this.close() }];
  });

  constructor() {
    effect(() => {
      const raw = this.rawInput();
      untracked(() => {
        if (this.validatorModel().rawInput !== raw) {
          this.validatorModel.set({ rawInput: raw });
        }
      });
    });

    effect(() => {
      const modelRaw = this.validatorModel().rawInput;
      untracked(() => {
        if (this.rawInput() !== modelRaw) {
          this.rawInput.set(modelRaw);
        }
      });
    });

    effect(() => {
      const isOpen = this.store.isImportModalOpen();
      const tab = this.store.importModalTab();
      const initialText = this.store.importInitialText();
      const initialFileName = this.store.importInitialFileName();

      untracked(() => {
        if (isOpen) {
          this.activeTab.set(tab);
          this.copiedPrompt.set(false);
          if (initialText) {
            this.rawInput.set(initialText);
            this.fileName.set(initialFileName);
            this.runValidation();
          } else {
            this.validationResult.set(null);
            this.fileName.set('');
          }
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.copiedTimer) clearTimeout(this.copiedTimer);
    });
  }

  selectTab(tab: 'guide' | 'validator') {
    this.activeTab.set(tab);
  }

  onRawInputCleared() {
    this.fileName.set('');
    if (!this.validatorModel().rawInput.trim()) {
      this.validationResult.set(null);
    }
  }

  onValidateSubmit(event: Event) {
    event.preventDefault();
    this.runValidation();
  }

  onInputChanged(event: Event) {
    const val = (event.target as HTMLTextAreaElement).value;
    this.rawInput.set(val);
    this.fileName.set('');
    if (!val.trim()) {
      this.validationResult.set(null);
    }
  }

  onUnitChanged(unit: 'marbles' | 'usd') {
    this.amountUnit.set(unit);
    if (this.rawInput().trim()) {
      this.runValidation();
    }
  }

  async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    this.rawInput.set(text);
    this.fileName.set(file.name);
    this.activeTab.set('validator');
    this.runValidation();
    input.value = '';
  }

  loadSampleCsv() {
    this.rawInput.set(this.sampleCsv);
    this.fileName.set('sample-marbles.csv');
    this.amountUnit.set('marbles');
    this.activeTab.set('validator');
    this.runValidation();
  }

  runValidation() {
    const result = this.importService.validateAuto(this.rawInput(), this.fileName(), {
      amountUnit: this.amountUnit(),
      marbleMultiplier: this.store.marbleMultiplier(),
    });
    this.validationResult.set(result);
  }

  async copyPrompt() {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(this.aiPrompt);
        this.copiedPrompt.set(true);
        if (this.copiedTimer) clearTimeout(this.copiedTimer);
        this.copiedTimer = setTimeout(() => this.copiedPrompt.set(false), 2500);
      } catch {
        // Ignore clipboard denial in restricted contexts
      }
    }
  }

  downloadSampleCsv() {
    if (typeof window === 'undefined') return;
    const blob = new Blob([this.sampleCsv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'marble-finances-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  close() {
    this.store.closeImportModal();
  }
}
