import { expect, test } from './fixtures';
import { Game } from './game';

test('shows the question while a late font loads, and does not move it when the font arrives', async ({ page }) => {
  let deliver = () => {};
  const isLate = new Promise<void>((resolve) => (deliver = resolve));
  await page.route('**/*.woff2', async (route) => {
    await isLate;
    await route.continue();
  });
  // Playwright's own screenshot waits for the fonts.
  const browser = await page.context().newCDPSession(page);
  const picture = async () => (await browser.send('Page.captureScreenshot')).data;

  const game = new Game(page);
  await page.goto('', { waitUntil: 'commit' });
  await game.isReady();
  await game.play();

  // The time is running, so the person must be able to read the question.
  const asked = await picture();
  const question = game.run.locator('.run-question');
  await question.evaluate((element) => (element.style.visibility = 'hidden'));
  const without = await picture();
  await question.evaluate((element) => (element.style.visibility = ''));
  expect(asked === without, 'the question is invisible').toBe(false);

  const font = page.waitForResponse('**/*.woff2');
  deliver();
  await (await font).finished();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  expect((await picture()) === asked, 'the screen changed').toBe(true);
});
