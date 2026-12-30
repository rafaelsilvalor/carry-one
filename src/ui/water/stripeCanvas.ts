import type { WaterColors } from '../theme/format';
import type { Floating } from './constants';

/** The left edge of the stripe: a line, by where it is at the top of the screen and what it moves for each pixel down. */
export interface Edge {
  atTop: number;
  slope: number;
}

export interface StripeFrame {
  seconds: number;
  /** Already painted, to stretch over the screen. Without it, what is behind the canvas shows. */
  water: CanvasImageSource | null;
  colors: WaterColors;
  /** `null` without one. */
  stripe: string | null;
  edge: Edge;
  /** In pixels from the top of the screen. */
  tideTop: number;
  floating: readonly Floating[];
  /** The one under the pointer. */
  lit: Floating | undefined;
}

export const constantFont = '"STIX Two Constants"';

const margin = 34;

/** Where a number is on the screen, in pixels, and its size. */
export function placeOf({ height, across, sway, size }: Floating, edge: Edge, screen: { width: number; height: number }) {
  const scale = Math.min(1, screen.width / 1280);
  const y = screen.height + 60 - height * (screen.height + 120);
  const left = edge.atTop + edge.slope * y + margin;
  const right = screen.width - margin;
  const swing = Math.min(16 * scale, Math.max(0, right - left) / 4);
  const x = left + swing + across * Math.max(0, right - left - 2 * swing) + sway * swing;
  return { x, y, size: (28 + 30 * size) * scale };
}

/** The whole picture behind the screen. */
export function paintScene(context: CanvasRenderingContext2D, screen: { width: number; height: number }, frame: StripeFrame): void {
  const { seconds, water, colors, stripe, edge, tideTop, floating, lit } = frame;
  const { width, height } = screen;
  if (water === null) context.clearRect(0, 0, width, height);
  else context.drawImage(water, 0, 0, width, height);
  context.save();
  if (stripe !== null) {
    context.beginPath();
    context.moveTo(edge.atTop, 0);
    context.lineTo(width, 0);
    context.lineTo(width, height);
    context.lineTo(edge.atTop + edge.slope * height, height);
    context.clip();
    context.globalAlpha = 0.45;
    context.fillStyle = stripe;
    context.fillRect(0, 0, width, height);
  }

  wave(context, screen, colors.crest, 0.45, tideTop - 10, 9, seconds * 64);
  wave(context, screen, colors.tide, 0.8, tideTop, 7, seconds * 88 + 90);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const one of floating) {
    const { x, y, size } = placeOf(one, edge, screen);
    context.save();
    context.translate(x, y);
    context.rotate(one.turn);
    context.scale(1 + 0.1 * one.breath, 1 + 0.1 * one.breath);
    context.globalAlpha = one === lit ? 0.95 : visible(one.height) * (0.34 + 0.24 * one.size) * (1 + 0.18 * one.breath);
    context.fillStyle = context.strokeStyle = colors.crest;
    context.font = `italic 600 ${size}px ${constantFont}, Georgia, serif`;
    write(context, one.constant.symbol, size);
    context.restore();
  }
  context.restore();
}

/** It comes and goes slowly at the ends of the climb. */
export function visible(height: number): number {
  return Math.min(1, height * 7) * Math.min(1, (1 - height) * 5);
}

function wave(
  context: CanvasRenderingContext2D,
  { width, height }: { width: number; height: number },
  color: string,
  alpha: number,
  top: number,
  swell: number,
  shift: number,
): void {
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, height);
  for (let x = 0; x <= width + 12; x += 12) context.lineTo(x, top + swell * Math.sin((x + shift) / 51));
  context.lineTo(width, height);
  context.fill();
}

/** The font has no sign for a root, so it is drawn over the number. */
function write(context: CanvasRenderingContext2D, symbol: string, size: number): void {
  if (!symbol.startsWith('√')) return context.fillText(symbol, 0, 0);
  context.fillText(symbol.slice(1), size * 0.18, 0);
  context.lineWidth = size * 0.07;
  context.beginPath();
  context.moveTo(-size * 0.42, size * 0.06);
  context.lineTo(-size * 0.3, 0);
  context.lineTo(-size * 0.18, size * 0.38);
  context.lineTo(size * 0.02, -size * 0.44);
  context.lineTo(size * 0.5, -size * 0.44);
  context.stroke();
}
