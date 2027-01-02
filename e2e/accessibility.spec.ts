import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('Accessibility (WCAG 2.2 AA via axe-core)', () => {
  test('should have zero WCAG AA violations on the welcome screen and import guide modal', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.ensureWelcomeScreen();

    const welcomeResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(welcomeResults.violations).toEqual([]);

    await page.getByRole('button', { name: /Import Guide & CSV Converter/i }).click();
    const importDialog = page.getByRole('dialog', { name: 'Data Import Guide & Validator' });
    await expect(importDialog).toBeVisible();
    await expect(importDialog).toHaveCSS('opacity', '1');

    const importResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(importResults.violations).toEqual([]);
  });

  test('should have zero WCAG AA violations on the portfolio canvas and delete month dialog', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.startNewPortfolio();

    const hud = page.getByRole('complementary', { name: 'Active month summary' });
    await expect(hud).toBeVisible();
    await expect(hud).toHaveCSS('opacity', '1');
    await expect(page.locator('#canvas-wrapper')).toHaveCSS('opacity', '1');

    const canvasResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(canvasResults.violations).toEqual([]);

    const year = new Date().getFullYear();
    await page.getByRole('button', { name: `Delete January ${year}`, exact: true }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Delete Month?' });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toHaveCSS('opacity', '1');

    const modalResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(modalResults.violations).toEqual([]);
  });

  test('should have zero WCAG AA violations on populated demo board, Add Asset modal, and Settings modal', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();
    await expect(page.locator('#canvas-wrapper')).toHaveCSS('opacity', '1');

    // The spatial overview canvas renders month boards at scale(0.28), so disable only target-size there.
    const boardResults = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .disableRules(['target-size'])
      .analyze();
    expect(boardResults.violations).toEqual([]);

    // Open Add Asset modal and verify focus trap keeps focus inside dialog
    await page.getByRole('button', { name: 'Add Asset' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add Asset' });
    await expect(addDialog).toBeVisible();
    await expect(addDialog).toHaveCSS('opacity', '1');

    await page.keyboard.press('Tab');
    const isInsideDialog = await addDialog.evaluate((el) => el.contains(document.activeElement));
    expect(isInsideDialog).toBe(true);

    const addModalResults = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(WCAG_TAGS)
      .analyze();
    expect(addModalResults.violations).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(addDialog).toBeHidden();

    // Open Settings modal via overflow menu
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: /Settings/i }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Financial Scale' });
    await expect(settingsDialog).toBeVisible();
    await expect(settingsDialog).toHaveCSS('opacity', '1');

    const settingsResults = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(WCAG_TAGS)
      .analyze();
    expect(settingsResults.violations).toEqual([]);
  });

  test('should have zero WCAG AA violations on both slides of Portfolio Analysis modal', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    await page.getByRole('button', { name: 'Analysis', exact: true }).click();
    const analysisDialog = page.getByRole('dialog', { name: 'Portfolio Analysis' });
    await expect(analysisDialog).toBeVisible();

    const slide1Results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(WCAG_TAGS)
      .analyze();
    expect(slide1Results.violations).toEqual([]);

    await page.getByRole('tab', { name: 'View Projections' }).click();
    await expect(page.locator('#lowerBoundInput')).toBeVisible();

    const slide2Results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(WCAG_TAGS)
      .analyze();
    expect(slide2Results.violations).toEqual([]);
  });
});
