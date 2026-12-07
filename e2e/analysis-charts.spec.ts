import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

test.describe('Portfolio Analysis Charts', () => {
  test('should render non-empty Composition and Projections charts inside Portfolio Analysis modal', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    await page.getByRole('button', { name: 'Analysis', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Portfolio Analysis' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'View Portfolio Composition' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    const canvases = page.locator('app-portfolio-charts-modal canvas');
    await expect(canvases).toHaveCount(2);

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const nodes = Array.from(document.querySelectorAll('app-portfolio-charts-modal canvas'));
          if (nodes.length !== 2) return false;
          return nodes.every((canvas) => {
            const el = canvas as HTMLCanvasElement;
            const rect = el.getBoundingClientRect();
            const ctx = el.getContext('2d');
            if (!ctx || el.width === 0 || el.height === 0 || rect.width <= 200 || rect.height <= 150) {
              return false;
            }
            const img = ctx.getImageData(0, 0, el.width, el.height).data;
            let nonZeroPixels = 0;
            for (let i = 3; i < img.length; i += 4) {
              if (img[i] > 0) {
                nonZeroPixels++;
                if (nonZeroPixels > 500) return true;
              }
            }
            return false;
          });
        });
      })
      .toBe(true);

    const slide1Canvas = canvases.nth(0);
    const box1 = await slide1Canvas.boundingBox();
    expect(box1).not.toBeNull();
    await page.mouse.move(box1!.x + box1!.width / 2, box1!.y + box1!.height / 2);
    await expect(page.locator('app-portfolio-charts-modal .custom-tooltip')).toBeVisible();

    await page.getByRole('tab', { name: 'View Projections' }).click();
    await expect(page.getByRole('tab', { name: 'View Projections' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.locator('#futureMonthsInput').fill('12');

    await page.getByRole('button', { name: 'Back — Close Portfolio Analysis' }).click();
    await expect(page.getByRole('heading', { name: 'Portfolio Analysis' })).toBeHidden();
  });
});
