import type { Page } from '@playwright/test';
import scenario from '../scenarios/climb-add-sub.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { Game } from './game';
import { visitScreens } from './screens';
import { longTexts } from './texts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const viewport of [
  { width: 320, height: 568 },
  { width: 1280, height: 800 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('shows texts 40% longer in every screen, whole and without scrolling sideways', async ({ page }) => {
      const game = new Game(page, longTexts);
      await game.openWithHeldClock('?pseudo');
      await expect(page.getByLabel(longTexts.text('language.label'))).toHaveValue(longTexts.locale);
      await visitScreens(game, async (screen) => {
        expect.soft(await brokenTexts(page), screen).toEqual([]);
      });
    });

    test('shows the start whole with texts 40% longer and letters twice as large', async ({ page }) => {
      const game = new Game(page, longTexts);
      await game.openWithHeldClock('?pseudo');
      await page.addStyleTag({ content: ':root { font-size: 200%; }' });
      expect(await brokenTexts(page)).toEqual([]);
      await game.chooseNextClimb();
      expect(await brokenTexts(page)).toEqual([]);
    });

    test('shows the longest chain whole, also after a mistake and in the result', async ({ page }) => {
      // The scenario on the screen has no chains.
      const rungs = scenario.rungs.map((rung) => ({ ...rung, skills: ['chain_3step'] }));
      await page.route('**/scenarios/climb-add-sub.json*', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify({ ...scenario, rungs })}` }),
      );
      const game = new Game(page, longTexts);
      await game.openWithHeldClock('?pseudo');
      await game.play();
      const longest = /^\d × \d [+−] \d\d [+−] \d\d$/;
      while (!longest.test(await game.question())) await game.answer('right');
      expect(await brokenTexts(page)).toEqual([]);
      expect(await game.answer('wrong')).toBe('miss');
      expect(await brokenTexts(page)).toEqual([]);
      await game.question();
      await game.leave();
      await expect(game.result.locator('.weak-example .sr-only')).toHaveText(longest);
      expect(await brokenTexts(page)).toEqual([]);
    });
  });
}

/** Every text that leaves the screen or its box, is cut, or lies over another one. */
function brokenTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) problems.push('the page scrolls sideways');

    // What covers the rest of the screen is judged alone.
    const top = document.querySelector('dialog[open]') ?? document.querySelector('.run-shout') ?? document.body;
    const isRun = document.querySelector('.run') !== null;
    // A number has a node for each digit, and is one text.
    const number = '.digits, .run-answer';
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_ALL, (node) => {
      if (node.parentElement?.closest(number)) return NodeFilter.FILTER_REJECT;
      const isText = node.nodeType === Node.TEXT_NODE || (node instanceof Element && node.matches(number));
      return isText ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    });
    const texts: { name: string; box: DOMRect; isSticky: boolean }[] = [];

    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || !node.textContent?.trim() || parent.closest('.sr-only, [hidden], script, option')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const name = `"${node.textContent}"`;
      if (box.width === 0) {
        if (parent.checkVisibility()) problems.push(`${name} has no size`);
        continue;
      }
      if (box.left < -0.5 || box.right > innerWidth + 0.5) problems.push(`${name} leaves the screen`);
      // Only the start and the result may scroll down.
      if (isRun && (box.top < -0.5 || box.bottom > innerHeight + 0.5)) problems.push(`${name} leaves the screen`);
      for (let around: Element | null = parent; around; around = around.parentElement) {
        const cuts = getComputedStyle(around).overflowX !== 'visible' || around.matches('button, dialog');
        const outside = around.getBoundingClientRect();
        if (cuts && (box.left < outside.left - 0.5 || box.right > outside.right + 0.5)) {
          problems.push(`${name} does not fit in its ${around.nodeName.toLowerCase()}`);
        }
      }
      texts.push({ name, box, isSticky: parent.closest('.screen-actions') !== null });
    }

    // A line box is taller than its letters, so only the middle of each text counts.
    const middle = ({ top: start, height }: DOMRect) => [start + height / 4, start + (height * 3) / 4] as const;
    texts.forEach((a, i) => {
      for (const b of texts.slice(i + 1)) {
        // The action stays over the end of a long page, which scrolls under it.
        if (a.isSticky !== b.isSticky) continue;
        const [aTop, aBottom] = middle(a.box);
        const [bTop, bBottom] = middle(b.box);
        const isOver = a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && aTop < bBottom && bTop < aBottom;
        if (isOver) problems.push(`${a.name} is over ${b.name}`);
      }
    });

    for (const control of top.querySelectorAll('button, select')) {
      const { left, right, top: start, bottom } = control.getBoundingClientRect();
      const isAction = control.matches('.play');
      if (left < -0.5 || right > innerWidth + 0.5 || (isAction && (start < 0 || bottom > innerHeight + 0.5))) {
        problems.push(`the button "${control.textContent}" leaves the screen`);
      }
    }
    return problems;
  });
}
