import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

test.describe('Import Guide & Validation', () => {
  test('should validate invalid CSV with explainability and import sample CSV from welcome screen', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.ensureWelcomeScreen();

    await expect(page.getByRole('button', { name: /Load Portfolio/i })).toBeVisible();
    await page.getByRole('button', { name: /Import Guide & CSV Converter/i }).click();
    await expect(page.getByRole('heading', { name: 'Data Import Guide & Validator' })).toBeVisible();

    await page.getByRole('tab', { name: 'CSV / JSON Validator' }).click();
    await page
      .getByLabel(/Paste Marbles CSV or JSON/i)
      .fill('month,section,category,item,amount\n2026-01,expenses,fixed,Rent,invalid');
    await page.getByRole('button', { name: 'Validate Data' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Row 2');
    await expect(alert).toContainText('How to fix:');

    await page.getByRole('tab', { name: 'Conversion Guide' }).click();
    await page.getByRole('button', { name: 'Try Sample in Validator' }).click();
    await expect(page.getByRole('status')).toContainText('Valid CSV portfolio ready to import');

    await page.getByRole('button', { name: 'Import Portfolio' }).click();
    await expect(page.getByRole('heading', { name: 'January 2026' })).toBeVisible();
  });
});
