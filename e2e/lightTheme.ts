import type { Page } from '@playwright/test';
import { expect } from './fixtures';

/** The whole game with the light theme of the tests among its themes. */
export const lightThemeAddress = 'e2e/themes/';

/** Opens the page with `open`, and with that theme already chosen. */
export async function inLightTheme(page: Page, open: () => Promise<void>): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('carry-one.theme', 'paper'));
  await open();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
}
