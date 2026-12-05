// @vitest-environment jsdom
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalButton, ModalComponent } from './modal.component';

@Component({
  imports: [ModalComponent],
  template: `
    <app-modal
      [isOpen]="isOpen()"
      [title]="title()"
      [description]="description()"
      [buttons]="buttons()"
      (dismiss)="onDismiss()"
    >
      <p data-testid="modal-body">Body content</p>
    </app-modal>
  `,
})
class ModalHostComponent {
  isOpen = signal(false);
  title = signal('Confirm Action');
  description = signal('Are you sure?');
  buttons = signal<ModalButton[]>([]);
  onDismiss = vi.fn();
}

describe('ModalComponent', () => {
  let fixture: ComponentFixture<ModalHostComponent>;
  let host: ModalHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalHostComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    fixture = TestBed.createComponent(ModalHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should mark closed modal as inert and invisible, and open when isOpen becomes true', () => {
    const dialog = fixture.debugElement.query(By.css('[role="dialog"]'));
    expect(dialog.nativeElement.hasAttribute('inert')).toBe(true);
    expect(dialog.nativeElement.className).toContain('invisible');

    host.isOpen.set(true);
    fixture.detectChanges();

    expect(dialog.nativeElement.hasAttribute('inert')).toBe(false);
    expect(dialog.nativeElement.className).not.toContain('invisible');
    expect(dialog.nativeElement.getAttribute('aria-modal')).toBe('true');
    expect(fixture.debugElement.query(By.css('[data-testid="modal-body"]'))).not.toBeNull();
  });

  it('should emit dismiss on Escape only when open, and on close button click', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.onDismiss).not.toHaveBeenCalled();

    host.isOpen.set(true);
    fixture.detectChanges();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.onDismiss).toHaveBeenCalledTimes(1);

    const closeBtn = fixture.debugElement.query(
      By.css('button[aria-label="Close Confirm Action"]'),
    );
    closeBtn.nativeElement.click();
    expect(host.onDismiss).toHaveBeenCalledTimes(2);
  });

  it('should render footer buttons with alignment, disabled state, and action callbacks', () => {
    const primaryAction = vi.fn();
    const secondaryAction = vi.fn();
    host.isOpen.set(true);
    host.buttons.set([
      { label: 'Delete', type: 'danger', align: 'start', action: secondaryAction },
      { label: 'Cancel', type: 'secondary', action: vi.fn(), disabled: true },
      { label: 'Confirm', type: 'primary', action: primaryAction },
    ]);
    fixture.detectChanges();

    const buttons = fixture.debugElement.queryAll(By.css('.pt-4 button'));
    expect(buttons).toHaveLength(3);
    expect(buttons[0].nativeElement.className).toContain('mr-auto');
    expect(buttons[1].nativeElement.disabled).toBe(true);

    buttons[0].nativeElement.click();
    buttons[2].nativeElement.click();
    expect(secondaryAction).toHaveBeenCalledTimes(1);
    expect(primaryAction).toHaveBeenCalledTimes(1);
  });

  it('should emit dismiss on backdrop click when open, ignore inner clicks, and link aria-labelledby', () => {
    host.isOpen.set(true);
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(By.css('[role="dialog"]')).nativeElement as HTMLElement;
    const heading = fixture.debugElement.query(By.css('h2')).nativeElement as HTMLElement;
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(heading.id).toMatch(/^modal-title-\d+$/);

    const innerBody = fixture.debugElement.query(By.css('[data-testid="modal-body"]')).nativeElement as HTMLElement;
    innerBody.click();
    expect(host.onDismiss).not.toHaveBeenCalled();

    dialog.click();
    expect(host.onDismiss).toHaveBeenCalledTimes(1);
  });
});
