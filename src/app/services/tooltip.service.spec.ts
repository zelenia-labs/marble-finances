// @vitest-environment jsdom
import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipService } from './tooltip.service';

describe('TooltipService', () => {
  let service: TooltipService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TooltipService],
    });
    service = TestBed.inject(TooltipService);
  });

  it('should call hide when text is empty or whitespace', () => {
    const hideSpy = vi.spyOn(service, 'hide');
    const target = document.createElement('button');
    service.show(target, 'Visible');
    expect(service.getTooltipLabel()()).toBe('Visible');

    service.show(target, '   ');
    expect(hideSpy).toHaveBeenCalledTimes(1);
    expect(service.getTooltipLabel()()).toBe('Visible');
  });

  it('should position popover and clamp within viewport bounds', () => {
    const showPopover = vi.fn();
    const hidePopover = vi.fn();
    const popoverEl = document.createElement('div') as HTMLDivElement & {
      showPopover: () => void;
      hidePopover: () => void;
    };
    popoverEl.showPopover = showPopover;
    popoverEl.hidePopover = hidePopover;
    popoverEl.getBoundingClientRect = () =>
      ({ width: 120, height: 32, top: 0, left: 0, right: 120, bottom: 32 }) as DOMRect;

    const arrow = document.createElement('div');
    arrow.className = 'tooltip-arrow';
    popoverEl.appendChild(arrow);

    service.setPopoverRef(new ElementRef(popoverEl));

    const anchor = document.createElement('button');
    anchor.getBoundingClientRect = () =>
      ({ width: 40, height: 30, top: 20, left: 2, right: 42, bottom: 50 }) as DOMRect;

    service.show(anchor, 'Zoom In');
    expect(showPopover).toHaveBeenCalledTimes(1);
    expect(parseFloat(popoverEl.style.left)).toBeGreaterThanOrEqual(10);
    expect(parseFloat(popoverEl.style.top)).toBe(60); // top < 100 flips below anchor (50 + 10)

    service.hide();
    expect(hidePopover).toHaveBeenCalledTimes(1);
  });
});
