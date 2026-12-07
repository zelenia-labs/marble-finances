import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

test.describe('Canvas Interactions, History & Compare', () => {
  test('should close overflow menu when opening Version History and support marble & title interactions', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    const menu = await portfolio.openOverflowMenu();
    await page.getByRole('menuitem', { name: /Version History/i }).click();
    await expect(menu).toBeHidden();

    const historyPanel = page.locator('app-history-panel nav');
    await expect(historyPanel).toHaveAttribute('aria-hidden', 'false');

    await portfolio.clickCanvasOutside(20, 200);
    await expect(historyPanel).toHaveAttribute('aria-hidden', 'true');

    const hud = page.getByRole('complementary', { name: 'Active month summary' });
    await expect(hud).toBeVisible();
    const hudBox = await hud.boundingBox();
    const viewport = page.viewportSize();
    expect(hudBox).not.toBeNull();
    expect(hudBox!.y).toBeGreaterThan((viewport?.height ?? 720) / 2);

    const latestBoard = portfolio.latestMonthBoard();
    await expect(latestBoard).toBeInViewport();
    await hud.getByRole('button', { name: /Zoom in to/i }).click();

    const firstStack = latestBoard.locator('app-marble-stack svg g[data-type="grid"] g.interactive-element').first();
    await firstStack.hover();
    await firstStack.click();

    const firstAssetPill = latestBoard.locator('app-asset-category [role="button"]').first();
    await firstAssetPill.click();
    await expect(latestBoard.getByRole('button', { name: 'Delete', exact: true }).first()).toBeVisible();
  });

  test('should open Compare Months modal and render comparison overlay', async ({ page }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    await page.getByRole('button', { name: 'Compare' }).click();
    const compareDialog = page.getByRole('dialog', { name: 'Compare Months' });
    await expect(compareDialog).toBeVisible();

    await compareDialog.getByRole('button', { name: 'Compare', exact: true }).click();
    await expect(compareDialog).toBeHidden();

    await expect(page.locator('app-comparison-overlay')).toBeVisible();
  });

  test('should export portfolio JSON backup via Backup Portfolio menu item', async ({ page }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    await portfolio.openOverflowMenu();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Backup Portfolio/i }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });
});
