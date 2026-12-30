// Draws the icons of the game again: node scripts/icons.mjs
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const font = readFileSync('src/ui/fonts/archivo-condensed-latin.woff2').toString('base64');

/** The band of a question, with what the game is about: carrying one. `share` is the part of the width that it takes. */
const drawing = (share) => `<style>
  @font-face { font-family: Icon; src: url(data:font/woff2;base64,${font}); font-weight: 500 900 }
  body { margin: 0; height: 100vh; display: grid; place-items: center; background: linear-gradient(#1f86f0, #0f4fd6 55%, #071a63) }
  svg { width: ${share * 100}vw }
</style>
<svg viewBox="0 0 100 74">
  <path d="M0 12 L100 0 L85 74 L0 74 Z" fill="#ff2d55"/>
  <path d="M0 12 L87 1.6 L72 74 L0 74 Z" fill="#fff"/>
  <text x="37" y="64" text-anchor="middle" font-family="Icon" font-weight="900" font-size="66" fill="#071a63">+1</text>
</svg>`;

const browser = await chromium.launch();
for (const [name, size, share] of [
  ['icon-192', 192, 0.86],
  ['icon-512', 512, 0.86],
  // Android can cut it to a circle, and only keeps the middle for sure.
  ['icon-maskable-512', 512, 0.62],
  ['apple-touch-icon', 180, 0.78],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(drawing(share));
  await page.evaluate("document.fonts.load('900 66px Icon')");
  await page.screenshot({ path: `public/${name}.png` });
  await page.close();
}
await browser.close();
