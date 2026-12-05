// @vitest-environment jsdom
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { PanelComponent } from './panel.component';

@Component({
  imports: [PanelComponent],
  template: `
    <app-panel [isOpen]="isOpen()" [position]="position()" [ariaLabel]="'Side panel'">
      <p>Panel content</p>
      <div footer>Footer content</div>
    </app-panel>
  `,
})
class PanelHostComponent {
  isOpen = signal(false);
  position = signal<'left' | 'right'>('left');
}

describe('PanelComponent', () => {
  let fixture: ComponentFixture<PanelHostComponent>;
  let host: PanelHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PanelHostComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    fixture = TestBed.createComponent(PanelHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should toggle aria-hidden, inert, and left/right positioning classes', () => {
    const nav = fixture.debugElement.query(By.css('nav[aria-label="Side panel"]'));
    expect(nav.nativeElement.getAttribute('aria-hidden')).toBe('true');
    expect(nav.nativeElement.hasAttribute('inert')).toBe(true);
    expect(nav.nativeElement.className).toContain('left-0');

    host.isOpen.set(true);
    host.position.set('right');
    fixture.detectChanges();

    expect(nav.nativeElement.getAttribute('aria-hidden')).toBe('false');
    expect(nav.nativeElement.hasAttribute('inert')).toBe(false);
    expect(nav.nativeElement.className).toContain('right-0');
  });
});
