import {
  Component,
  ChangeDetectionStrategy,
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
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modal.component.html',
  host: {
    '(window:keydown.escape)': 'onEscape()',
  },
})
export class ModalComponent {
  isOpen = input<boolean>(false);
  title = input<string>('');
  description = input<string>('');
  widthClass = input<string>('w-[400px]');
  buttons = input<ModalButton[]>([]);
  dismiss = output<void>();

  // Unique ID for ARIA labeling
  readonly titleId = `modal-title-${++nextModalId}`;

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
