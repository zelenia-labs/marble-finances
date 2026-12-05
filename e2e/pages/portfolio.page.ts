import { expect, Locator, Page } from '@playwright/test';

export class PortfolioPage {
  constructor(private readonly page: Page) {}

  async ensureWelcomeScreen() {
    await this.page.locator('app-month-board, button:has-text("New Portfolio")').first().waitFor();
    const newPortfolioBtn = this.page.getByRole('button', { name: /New Portfolio/i });
    if (!(await newPortfolioBtn.isVisible().catch(() => false))) {
      await expect(async () => {
        if (await newPortfolioBtn.isVisible().catch(() => false)) return;
        const menu = this.page.getByRole('menu', { name: 'Portfolio options' });
        if (!(await menu.isVisible().catch(() => false))) {
          await this.page.getByRole('button', { name: 'More options' }).click();
          await expect(menu).toBeVisible({ timeout: 2000 });
        }
        await this.page.getByRole('menuitem', { name: /Unload Portfolio/i }).click();
        await expect(this.page.locator('app-month-board')).toHaveCount(0, { timeout: 2000 });
      }).toPass({ timeout: 10000 });
    }
    await expect(newPortfolioBtn).toBeVisible();
  }

  async startNewPortfolio() {
    await this.ensureWelcomeScreen();
    await this.page.getByRole('button', { name: /New Portfolio/i }).click();
    await expect(this.page.locator('app-month-board').first()).toBeVisible();
  }

  async openOverflowMenu() {
    await this.page.getByRole('button', { name: 'More options' }).click();
    const menu = this.page.getByRole('menu', { name: 'Portfolio options' });
    await expect(menu).toBeVisible();
    return menu;
  }

  async clickCanvasOutside(offsetX = 20, offsetY = 200) {
    const mainArea = this.page.locator('#main-area');
    const box = await mainArea.boundingBox();
    expect(box).not.toBeNull();
    await mainArea.click({ position: { x: offsetX, y: offsetY } });
  }

  latestMonthBoard(): Locator {
    return this.page.locator('app-month-board').last();
  }

  firstMonthBoard(): Locator {
    return this.page.locator('app-month-board').first();
  }
}
