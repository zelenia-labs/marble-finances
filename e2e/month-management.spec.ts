import { expect, test } from './fixtures';
import { PortfolioPage } from './pages/portfolio.page';

test.describe('Month Management & Asset Creation', () => {
  test('should rename a month inline and delete it via top-right button confirmation dialog', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.startNewPortfolio();

    const year = new Date().getFullYear();
    const initialMonthName = `January ${year}`;
    const updatedMonthName = `March ${year}`;

    const heading = portfolio.firstMonthBoard().locator('h1[contenteditable="true"]');
    await expect(heading).toHaveText(initialMonthName);
    await heading.click();
    await heading.fill(updatedMonthName);
    await heading.press('Enter');
    await expect(heading).toHaveText(updatedMonthName);

    const deleteMonthBtn = page.getByRole('button', { name: `Delete ${updatedMonthName}`, exact: true });
    await expect(deleteMonthBtn).toBeVisible();
    await deleteMonthBtn.click();

    const deleteDialog = page.getByRole('dialog', { name: 'Delete Month?' });
    await expect(deleteDialog).toBeVisible();

    await deleteDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(heading).toHaveText(updatedMonthName);

    await deleteMonthBtn.click();
    await deleteDialog.getByRole('button', { name: 'Delete Month', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Welcome to Marble Finances' })).toBeVisible();
  });

  test('should add a new asset via Add Asset modal and support Undo', async ({ page }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.startNewPortfolio();

    await page.getByRole('button', { name: 'Add Asset' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add Asset' });
    await expect(addDialog).toBeVisible();

    await addDialog.locator('input[type="text"]').first().fill('Checking');
    await addDialog.locator('input[type="number"]').first().fill('10');
    await addDialog.getByRole('button', { name: 'Add Asset', exact: true }).click();
    await expect(addDialog).toBeHidden();

    await page.getByRole('button', { name: 'Add Asset' }).click();
    await expect(addDialog).toBeVisible();
    await addDialog.locator('input[type="text"]').first().fill('Brokerage');
    await addDialog.locator('input[type="number"]').first().fill('15');
    await addDialog.getByRole('button', { name: 'Add Asset', exact: true }).click();
    await expect(addDialog).toBeHidden();

    await expect(portfolio.firstMonthBoard()).toContainText('Brokerage');
    await expect(portfolio.firstMonthBoard()).toContainText('$15K');

    const undoBtn = page.getByRole('button', { name: 'Undo last change' });
    await expect(undoBtn).toBeEnabled();
    await undoBtn.click();

    await expect(portfolio.firstMonthBoard()).not.toContainText('Brokerage');
    await expect(portfolio.firstMonthBoard()).toContainText('Checking');
  });

  test('should prompt ForwardModal when deleting an item from a prior month and apply forward', async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await expect(portfolio.firstMonthBoard()).toBeVisible();

    const timelineBtn = page.getByRole('button', { name: 'Timeline' });
    await timelineBtn.click();

    const timelineNav = page.getByRole('navigation', { name: 'Portfolio Timeline' });
    await expect(timelineNav).toHaveAttribute('aria-hidden', 'false');

    const firstYearGroup = timelineNav.locator('ul').first().locator('> li').first();
    const firstYearToggle = firstYearGroup.locator('> button');
    if ((await firstYearToggle.getAttribute('aria-expanded')) === 'false') {
      await firstYearToggle.click();
    }

    await firstYearGroup.locator('ul button').first().click();
    await timelineBtn.click();
    await expect(timelineBtn).toHaveAttribute('aria-expanded', 'false');

    const firstBoard = portfolio.firstMonthBoard();
    const lockToggle = firstBoard.getByTestId('month-lock-toggle');
    await expect(lockToggle).toHaveAttribute('aria-pressed', 'false');
    await lockToggle.click();
    await expect(lockToggle).toHaveAttribute('aria-pressed', 'true');

    const firstPill = firstBoard.locator('app-asset-category [role="button"]').first();
    await expect(firstPill).toBeInViewport();
    await firstPill.click();
    await firstBoard.getByRole('button', { name: 'Delete', exact: true }).first().click();

    const deleteDialog = page.getByRole('dialog', { name: /Delete/i });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete', exact: true }).click();

    const forwardDialog = page.getByRole('dialog', { name: 'Apply Forward?' });
    await expect(forwardDialog).toBeVisible();
    await forwardDialog.getByRole('button', { name: 'Apply Forward', exact: true }).click();
    await expect(forwardDialog).toBeHidden();
  });
});
