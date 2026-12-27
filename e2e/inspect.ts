import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** What axe finds in the screen as it is, and the rules it could check. */
export async function seriousProblems(page: Page): Promise<{ problems: string[]; checked: string[] }> {
  // Without the legacy mode, axe ends in a second page, where the held clock stops it.
  const { violations, passes } = await new AxeBuilder({ page }).setLegacyMode().analyze();
  const serious = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
  return {
    problems: serious.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`),
    checked: passes.map(({ id }) => id),
  };
}

/** Axe takes its steps with timers of zero, which would wait forever. The game has none of those. */
export async function freeAxeFromHeldClock(page: Page): Promise<void> {
  await page.evaluate(() => {
    const held = window.setTimeout;
    const free = (run: () => void, ms = 0) => (ms > 0 ? held(run, ms) : (queueMicrotask(run), 0));
    window.setTimeout = free as typeof window.setTimeout;
  });
}

/** Every text that leaves the screen or its box, is cut, or lies over another one. */
export function brokenTexts(page: Page): Promise<string[]> {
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
    const texts: { name: string; lines: DOMRect[]; isSticky: boolean }[] = [];

    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || !node.textContent?.trim() || parent.closest('.sr-only, [hidden], script, option')) continue;
      // It keeps its place, and nobody sees it.
      const { visibility, clipPath } = getComputedStyle(parent);
      if (visibility === 'hidden' || clipPath === 'inset(50%)') continue;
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
      // Each line apart, or a text that starts in the middle of a line would be over the one before it.
      texts.push({ name, lines: [...range.getClientRects()], isSticky: parent.closest('.screen-actions') !== null });
    }

    // A line box is taller than its letters, so only the middle of each text counts.
    const middle = ({ top: start, height }: DOMRect) => [start + height / 4, start + (height * 3) / 4] as const;
    const areOver = (a: DOMRect, b: DOMRect) => {
      const [aTop, aBottom] = middle(a);
      const [bTop, bBottom] = middle(b);
      return a.left < b.right - 1 && b.left < a.right - 1 && aTop < bBottom && bTop < aBottom;
    };
    texts.forEach((a, i) => {
      for (const b of texts.slice(i + 1)) {
        // The action stays over the end of a long page, which scrolls under it.
        if (a.isSticky !== b.isSticky) continue;
        const isOver = a.lines.some((one) => b.lines.some((other) => areOver(one, other)));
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
