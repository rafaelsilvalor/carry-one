import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

export { expect };

interface Fixtures {
  /** The same game on another device, with its own storage. */
  otherDevice: Page;
  /** Already chosen on the device before the game opens. `null` is a first visit, which on a computer is Blue. */
  chosenTheme: string | null;
}

/** Every test also fails with an error in the console of the browser. */
export const test = base.extend<Fixtures>({
  chosenTheme: ['mix', { option: true }],
  context: async ({ context, chosenTheme }, use) => {
    const errors = errorsOf(context);
    await choose(context, chosenTheme);
    await use(context);
    expect(errors, 'errors in the console').toEqual([]);
  },
  otherDevice: async ({ browser, chosenTheme }, use) => {
    const context = await browser.newContext();
    await choose(context, chosenTheme);
    const errors = errorsOf(context);
    await use(await context.newPage());
    expect(errors, 'errors in the console of the other device').toEqual([]);
    await context.close();
  },
});

/** Only what is not there yet, so a choice made in the game lasts. */
async function choose(context: BrowserContext, theme: string | null): Promise<void> {
  if (theme === null) return;
  await context.addInitScript((id) => {
    try {
      if (localStorage.getItem('carry-one.theme') === null) localStorage.setItem('carry-one.theme', id);
    } catch {
      // A test that blocks the storage.
    }
  }, theme);
}

function errorsOf(context: BrowserContext): string[] {
  const errors: string[] = [];
  context.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  context.on('weberror', (error) => errors.push(String(error.error())));
  return errors;
}
