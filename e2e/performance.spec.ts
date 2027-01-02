import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

test.describe('Performance Budgets (Core Web Vitals)', () => {
  test('should meet LCP and CLS budgets on initial portfolio load', async ({ page }) => {
    await page.addInitScript(() => {
      const perfState = { lcp: 0, cls: 0 };
      (window as unknown as { __perfMetrics: { lcp: number; cls: number } }).__perfMetrics =
        perfState;

      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) {
          perfState.lcp = last.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            perfState.cls += shift.value;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    await page.goto('/');

    const portfolio = new PortfolioPage(page);
    await portfolio.startNewPortfolio();
    await expect(page.locator('#canvas-wrapper')).toHaveCSS('opacity', '1');
    await page.waitForTimeout(300);

    const metrics = await page.evaluate(
      () => (window as unknown as { __perfMetrics: { lcp: number; cls: number } }).__perfMetrics,
    );

    expect(metrics.lcp).toBeLessThanOrEqual(2500);
    expect(metrics.cls).toBeLessThanOrEqual(0.1);
  });
});
