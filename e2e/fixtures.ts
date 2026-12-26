import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

export { expect };

interface Fixtures {
  /** The same game on another device, with its own storage. */
  otherDevice: Page;
}

/** Every test also fails with an error in the console of the browser. */
export const test = base.extend<Fixtures>({
  context: async ({ context }, use) => {
    const errors = errorsOf(context);
    await use(context);
    expect(errors, 'errors in the console').toEqual([]);
  },
  otherDevice: async ({ browser }, use) => {
    const context = await browser.newContext();
    const errors = errorsOf(context);
    await use(await context.newPage());
    expect(errors, 'errors in the console of the other device').toEqual([]);
    await context.close();
  },
});

function errorsOf(context: BrowserContext): string[] {
  const errors: string[] = [];
  context.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  context.on('weberror', (error) => errors.push(String(error.error())));
  return errors;
}
