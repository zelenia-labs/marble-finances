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
});
