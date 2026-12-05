import { expect, Page, test } from '@playwright/test';

async function ensureWelcomeScreen(page: Page) {
  await page.locator('app-month-board, button:has-text("New Portfolio")').first().waitFor();
  const newPortfolioBtn = page.getByRole('button', { name: /New Portfolio/i });
  if (!(await newPortfolioBtn.isVisible().catch(() => false))) {
    const moreBtn = page.getByRole('button', { name: 'More options' });
    await moreBtn.waitFor({ state: 'visible' });
    await moreBtn.click();
    const unloadMenuBtn = page.getByRole('menuitem', { name: /Unload Portfolio/i });
    await unloadMenuBtn.waitFor({ state: 'visible' });
    await unloadMenuBtn.click();
  }
  await expect(newPortfolioBtn).toBeVisible();
}

test.describe('Marble Finances — Critical User Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/');
  });

  test('should validate invalid CSV with explainability and import sample CSV from welcome screen', async ({
    page,
  }) => {
    await ensureWelcomeScreen(page);

    const loadBtn = page.getByRole('button', { name: /Load Portfolio/i });
    await expect(loadBtn).toBeVisible();

    await page.getByRole('button', { name: /Import Guide & CSV Converter/i }).click();
    await expect(page.getByRole('heading', { name: 'Data Import Guide & Validator' })).toBeVisible();

    // Switch to validator and test invalid CSV explainability
    await page.getByRole('tab', { name: 'CSV / JSON Validator' }).click();
    await page
      .getByLabel(/Paste Marbles CSV or JSON/i)
      .fill('month,section,category,item,amount\n2026-01,expenses,fixed,Rent,invalid');
    await page.getByRole('button', { name: 'Validate Data' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Row 2');
    await expect(alert).toContainText('How to fix:');

    // Switch back to guide, load sample CSV, and import it
    await page.getByRole('tab', { name: 'Conversion Guide' }).click();
    await page.getByRole('button', { name: 'Try Sample in Validator' }).click();
    await expect(page.getByRole('status')).toContainText('Valid CSV portfolio ready to import');

    await page.getByRole('button', { name: 'Import Portfolio' }).click();
    await expect(page.locator('h1', { hasText: 'January 2026' })).toBeVisible();
  });

  test('should rename a month inline and delete it via top-right button confirmation dialog', async ({
    page,
  }) => {
    await ensureWelcomeScreen(page);

    await page.getByRole('button', { name: /New Portfolio/i }).click();

    const year = new Date().getFullYear();
    const initialMonthName = `January ${year}`;
    const updatedMonthName = `March ${year}`;

    // Edit month name directly via inline editable heading
    const heading = page.locator('app-month-board h1[contenteditable="true"]').first();
    await expect(heading).toHaveText(initialMonthName);
    await heading.click();
    await heading.fill(updatedMonthName);
    await heading.press('Enter');

    await expect(heading).toHaveText(updatedMonthName);

    // Delete month via top-right corner button with confirmation dialog (cancel first, then confirm)
    const deleteMonthBtn = page.getByRole('button', { name: `Delete ${updatedMonthName}`, exact: true });
    await expect(deleteMonthBtn).toBeVisible();
    await deleteMonthBtn.click();

    const deleteDialog = page.getByRole('dialog', { name: 'Delete Month?' });
    await expect(deleteDialog).toBeVisible();

    await deleteDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.locator('app-month-board h1', { hasText: updatedMonthName })).toBeVisible();

    await deleteMonthBtn.click();
    await deleteDialog.getByRole('button', { name: 'Delete Month', exact: true }).click();

    // Deleting the only month returns cleanly to welcome screen
    await expect(page.getByRole('heading', { name: 'Welcome to Marble Finances' })).toBeVisible();
  });

  test('should close overflow menu when opening Version History and support marble & title interactions', async ({
    page,
  }) => {
    await expect(page.locator('app-month-board').first()).toBeVisible();

    // Open overflow menu and click Version History -> menu closes immediately
    await page.getByRole('button', { name: 'More options' }).click();
    const menu = page.getByRole('menu', { name: 'Portfolio options' });
    await expect(menu).toBeVisible();

    await page.getByRole('menuitem', { name: /Version History/i }).click();
    await expect(menu).toBeHidden();

    const historyPanel = page.locator('app-history-panel nav');
    await expect(historyPanel).toHaveAttribute('aria-hidden', 'false');

    // Click outside on main canvas closes history panel
    await page.locator('#main-area').click({ position: { x: 20, y: 200 } });
    await expect(historyPanel).toHaveAttribute('aria-hidden', 'true');

    // Verify bottom Active Month floating dock is visible at bottom of viewport and Zoom In focuses active month
    const hud = page.getByRole('complementary', { name: 'Active month summary' });
    await expect(hud).toBeVisible();
    const hudBox = await hud.boundingBox();
    const viewport = page.viewportSize();
    expect(hudBox).not.toBeNull();
    expect(hudBox!.y).toBeGreaterThan((viewport?.height ?? 720) / 2);

    const latestBoard = page.locator('app-month-board').last();
    await expect(latestBoard).toBeInViewport();
    await hud.getByRole('button', { name: /Zoom in to/i }).click();

    // Hover a marble block / slot on the active board and click an asset title pill without UI freezing
    const firstStack = latestBoard.locator('app-marble-stack svg g[data-type="grid"] g.interactive-element').first();
    await firstStack.hover();
    await firstStack.click();

    const firstAssetPill = latestBoard.locator('app-asset-category [role="button"]').first();
    await firstAssetPill.click();
    await expect(latestBoard.getByRole('button', { name: 'Delete', exact: true }).first()).toBeVisible();
  });

  test('should render non-empty Composition and Projections charts inside Portfolio Analysis modal', async ({
    page,
  }) => {
    await expect(page.locator('app-month-board').first()).toBeVisible();

    await page.getByRole('button', { name: 'Analysis', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Portfolio Analysis' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Portfolio Composition' })).toBeVisible();

    const canvases = page.locator('app-portfolio-charts-modal canvas');
    await expect(canvases).toHaveCount(2);

    // Wait for Chart.js canvases to lay out and draw visible pixels (not blank white boxes)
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

    // Hover Slide 1 chart triggers custom HTML tooltip
    const slide1Canvas = canvases.nth(0);
    const box1 = await slide1Canvas.boundingBox();
    expect(box1).not.toBeNull();
    await page.mouse.move(box1!.x + box1!.width / 2, box1!.y + box1!.height / 2);
    await expect(page.locator('app-portfolio-charts-modal .custom-tooltip')).toBeVisible();

    // Switch to Slide 2 (Projections) and verify projection inputs work
    await page.getByRole('tab', { name: 'View Projections' }).click();
    await expect(page.getByRole('heading', { name: 'Total Value & Projections' })).toBeVisible();
    await page.locator('#futureMonthsInput').fill('12');

    // Close modal cleanly
    await page.getByRole('button', { name: 'Close Portfolio Analysis' }).click();
    await expect(page.getByRole('heading', { name: 'Portfolio Analysis' })).toBeHidden();
  });
});
