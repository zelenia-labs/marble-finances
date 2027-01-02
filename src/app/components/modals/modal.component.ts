import { A11yModule } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import {
  Component,
  ChangeDetectionStrategy,
  effect,
  inject,
  input,
  output,
} from '@angular/core';

let nextModalId = 0;

export interface ModalButton {
  label: string;
  type?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'slate';
  action: () => void;
  disabled?: boolean;
  align?: 'start' | 'end';
}

@Component({
  selector: 'app-modal',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modal.component.html',
  host: {
    '(window:keydown.escape)': 'onEscape()',
  },
})
export class ModalComponent {
  private readonly document = inject(DOCUMENT);
  private previouslyFocusedElement: HTMLElement | null = null;
  private wasOpen = false;

  isOpen = input<boolean>(false);
  title = input<string>('');
  description = input<string>('');
  widthClass = input<string>('w-[400px]');
  buttons = input<ModalButton[]>([]);
  dismiss = output<void>();

  // Unique ID for ARIA labeling
  readonly titleId = `modal-title-${++nextModalId}`;

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open && !this.wasOpen) {
        this.previouslyFocusedElement =
          this.document.activeElement instanceof HTMLElement
            ? this.document.activeElement
            : null;
      } else if (!open && this.wasOpen) {
        if (this.previouslyFocusedElement?.isConnected) {
          this.previouslyFocusedElement.focus();
        }
        this.previouslyFocusedElement = null;
      }
      this.wasOpen = open;
    });
  }

  onBackdropClick(event: MouseEvent) {
    if (this.isOpen() && event.target === event.currentTarget) {
      this.dismiss.emit();
    }
  }

  onEscape() {
    if (this.isOpen()) {
      this.dismiss.emit();
    }
  }
}
