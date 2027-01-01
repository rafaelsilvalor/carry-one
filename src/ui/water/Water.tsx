import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../i18n/useI18n';
import { useTheme } from '../theme/useTheme';
import { climbSeconds, floatingAt, swayAt, type Constant, type Floating } from './constants';
import { creditBag, type Credit } from '../credits/credits';
import { useMotion } from './motion';
import { constantFont, paintScene, placeOf, visible, type Edge } from './stripeCanvas';
import './water.css';
import './panels.css';
import { paintWater, ringSeconds, type Ring } from './waterCanvas';

interface Props {
  /** Hits in a row: the tide of the stripe. */
  streak?: number | undefined;
  /** While true, the person may have asked for the water or the constants to stop. */
  isAsking?: boolean;
  /** Another object spreads another ring. */
  splash?: Splash | null;
  /** A constant that is clicked bursts, and becomes the name of someone whose open work the game uses. */
  hasCredits?: boolean;
  /** Without a stripe: the tide is all over the screen, and the constants stay on the right of the edge. */
  isOpen?: boolean;
}

export interface Splash {
  power: number;
}

interface Label {
  id: number;
  bornAt: number;
  credit: Credit;
  constant: Constant;
  height: number;
  /** In pixels, the middle of its lane. */
  lane: number;
  age: number;
}

/** The tide is at the top with this many hits in a row. */
const fullTide = 10;
/** A second click of the same burst must not open the page of the author. */
const ignoreLabelMs = 900;
const lanes = 9;

/** The person chose every color on the page, so there is nothing to draw. */
const forcedColors = '(forced-colors: active)';
function watchForcedColors(listener: () => void): () => void {
  const query = matchMedia(forcedColors);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** Moving water behind the screen, only in a theme that has it. The page needs two `WaterEdge` for the stripe. */
export function Water(props: Props) {
  const { theme, water } = useTheme();
  const areColorsForced = useSyncExternalStore(watchForcedColors, () => matchMedia(forcedColors).matches);
  if (theme?.shape === undefined || water === undefined) return null;
  return areColorsForced ? null : <Sea key={theme.id} {...props} />;
}

/** Two points of the left edge of the stripe, placed by CSS, so the drawing follows the bands in every tilt. */
export function WaterEdge() {
  const { water } = useTheme();
  if (water === undefined) return null;
  return (
    <>
      <span className="water-edge" aria-hidden="true" />
      <span className="water-edge" aria-hidden="true" />
    </>
  );
}

function Sea({ streak = 0, isAsking = false, splash = null, hasCredits = false, isOpen = false }: Props) {
  const { text } = useI18n();
  const { theme, tilt } = useTheme();
  const [motion] = useMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<readonly Label[]>([]);
  const wake = useRef<() => void>(() => {});
  const ring = useRef<Ring | null>(null);
  const draw = useRef(creditBag());
  const lastId = useRef(0);

  const shape = theme?.shape;
  const speed = { full: 1, soft: 0.45, still: 0 }[motion.pace];
  const waterSpeed = isAsking && !motion.waterInQuestions ? 0 : speed;
  const constantSpeed = isAsking && !motion.constantsInQuestions ? 0 : speed;

  /** What a frame reads: always the last render. */
  const readState = useEffectEvent(() => ({ isOpen, shape, speed, waterSpeed, constantSpeed, streak, labels }));
  const addLabel = useEffectEvent((label: Omit<Label, 'id' | 'bornAt' | 'credit' | 'age'>) => {
    const next = { ...label, id: lastId.current++, bornAt: performance.now(), credit: draw.current(), age: 0 };
    setLabels((before) => [...before, next]);
  });
  const dropLabels = useEffectEvent((gone: ReadonlySet<Label>) => {
    setLabels((before) => before.filter((label) => !gone.has(label)));
  });

  useEffect(() => {
    const front = canvas.current;
    const page = front?.parentElement;
    const context = front?.getContext('2d');
    if (!front || !page || !context) return;
    // Never on the page: where the actions cover the end of a WebGL canvas, Chromium can leave out its start.
    const back = document.createElement('canvas');
    let paint = paintWater(back);
    const lose = () => {
      paint = null;
      wake.current();
    };
    back.addEventListener('webglcontextlost', lose);

    let frame = 0;
    let before: number | null = null;
    let [waterTime, constantTime] = [8, 8];
    let [waterRate, constantRate] = [readState().waterSpeed, readState().constantSpeed];
    let tide: number | null = null;
    let screen = { width: 0, height: 0 };
    let edge: Edge = { atTop: 0, slope: 0 };
    let bed = { top: 0, bottom: 0 };
    let floating: Floating[] = [];
    let lit: string | null = null;
    /** The climbs that burst: the lane is empty until the next one. */
    const burst = new Set<string>();
    const nameOf = ({ lane, climb }: Floating) => `${lane} ${climb}`;

    const measure = () => {
      // Without the scroll bar, unlike the size of the window.
      screen = { width: front.clientWidth, height: front.clientHeight };
      const [one, other] = [...page.querySelectorAll('.water-edge')].map((mark) => mark.getBoundingClientRect());
      if (one && other && one.top !== other.top) {
        const slope = (other.left - one.left) / (other.top - one.top);
        edge = { atTop: one.left - slope * one.top, slope };
      }
      // What is at the bottom of the screen covers it.
      const floor = page.querySelector('.run-help') ?? page.querySelector('.run-keys, :not(.start-main) > .screen-actions');
      const isShown = floor !== null && getComputedStyle(floor).visibility !== 'hidden';
      bed = { top: screen.height * 0.22, bottom: isShown ? floor.getBoundingClientRect().top : screen.height };
      wake.current();
    };

    /** Only right before drawing, because another size erases the picture. */
    const fit = () => {
      const scale = Math.min(devicePixelRatio, 2);
      const [width, height] = [Math.round(screen.width * scale), Math.round(screen.height * scale)];
      if (front.width === width && front.height === height) return;
      [front.width, front.height] = [width, height];
      context.setTransform(scale, 0, 0, scale, 0, 0);
      // Soft shapes need few pixels, and this one costs the most on a simple computer.
      back.width = Math.max(1, Math.min(960, Math.round(screen.width * 0.75)));
      back.height = Math.max(1, Math.round((back.width * screen.height) / Math.max(1, screen.width)));
    };

    const step = (now: number) => {
      const seconds = before === null ? 0 : Math.min((now - before) / 1000, 0.05);
      before = now;
      const state = readState();
      if (state.shape?.water === undefined) return;
      fit();
      const ease = Math.min(1, seconds * 5);
      const towards = (value: number, goal: number) => (Math.abs(goal - value) < 0.004 ? goal : value + (goal - value) * ease);
      // What the person turned off in questions stops as the question comes, and not a moment later.
      const isWaterOff = state.waterSpeed === 0;
      waterRate = isWaterOff ? 0 : towards(waterRate, state.waterSpeed);
      constantRate = state.constantSpeed === 0 ? 0 : towards(constantRate, state.constantSpeed);
      if (isWaterOff) ring.current = null;
      waterTime += seconds * waterRate;
      constantTime += seconds * constantRate;

      const full = Math.min(state.streak, fullTide) / fullTide;
      const goal = bed.bottom - 26 - full * (bed.bottom - 26 - bed.top);
      tide = tide === null || isWaterOff || Math.abs(goal - tide) < 0.5 ? goal : tide + (goal - tide) * ease;

      if (ring.current !== null) {
        ring.current = { ...ring.current, age: ring.current.age + seconds };
        if (ring.current.age > ringSeconds) ring.current = null;
      }
      const { water, stripe } = state.shape;
      paint?.({ seconds: waterTime, colors: water, ring: ring.current });
      floating = floatingAt(constantTime, lanes).filter((one) => !burst.has(nameOf(one)));
      const under = floating.find((one) => nameOf(one) === lit);
      paintScene(context, screen, { seconds: waterTime, water: paint && back, colors: water, stripe: state.isOpen ? null : stripe, edge, tideTop: tide, floating, lit: under });
      moveLabels(state.labels, state.speed, seconds);

      const isMoving = waterRate + constantRate + state.waterSpeed + state.constantSpeed > 0;
      frame = 0;
      if (isMoving || ring.current !== null || tide !== goal || state.labels.length > 0) wake.current();
      else before = null;
    };

    /** The more names there are, the faster they leave, so none has to vanish on the way. */
    const moveLabels = (all: readonly Label[], pace: number, seconds: number) => {
      const gone = new Set<Label>();
      const rate = (pace * (1 + 0.35 * Math.max(0, all.length - 1))) / climbSeconds;
      for (const label of all) {
        label.age += seconds;
        label.height += seconds * rate;
        const element = names.current?.querySelector<HTMLElement>(`[data-id="${label.id}"]`);
        if (!element) continue;
        const { offsetWidth: width, offsetHeight: height } = element;
        const y = screen.height + 60 - label.height * (screen.height + 120);
        const x = Math.min(screen.width - width - 8, label.lane + 30 * swayAt(label.constant, label.height) - width / 2);
        element.style.transform = `translate(${x}px, ${y - height / 2}px)`;
        if (y < -height || (pace === 0 && label.age > 6)) gone.add(label);
      }
      if (gone.size > 0) dropLabels(gone);
    };

    const find = (event: PointerEvent | MouseEvent): Floating | undefined => {
      if (!hasCredits || (event.target instanceof Element && event.target.closest('button, a, label, .screen-actions, .menu-list'))) return undefined;
      const near = floating
        .filter(({ height }) => visible(height) > 0.35)
        .map((one) => ({ one, place: placeOf(one, edge, screen) }))
        .map(({ one, place }) => ({ one, far: Math.hypot(place.x - event.clientX, place.y - event.clientY), size: place.size }))
        .filter(({ far, size }) => far < Math.max(30, size * 0.8));
      return near.sort((a, b) => a.far - b.far)[0]?.one;
    };
    const point = (event: PointerEvent) => {
      const found = find(event);
      const next = found === undefined ? null : nameOf(found);
      if (next === lit) return;
      lit = next;
      page.style.cursor = found === undefined ? '' : 'pointer';
      wake.current();
    };
    const click = (event: MouseEvent) => {
      const found = find(event);
      if (found === undefined) return;
      const { x, y } = placeOf(found, edge, screen);
      burst.add(nameOf(found));
      lit = null;
      page.style.cursor = '';
      addLabel({ constant: found.constant, height: found.height, lane: x });
      if (readState().speed > 0) ring.current = { x: x / screen.width, y: y / screen.height, power: 0.4, age: 0 };
      wake.current();
    };

    wake.current = () => {
      if (frame === 0) frame = requestAnimationFrame(step);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    // A tall help takes room from it, and moves the bands.
    const stage = page.querySelector('.run-stage');
    if (stage !== null) observer.observe(stage);
    addEventListener('resize', measure);
    void document.fonts.load(`italic 600 40px ${constantFont}`, 'π').then(() => wake.current(), () => {});
    if (hasCredits) {
      page.addEventListener('pointermove', point);
      page.addEventListener('click', click);
    }
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
      observer.disconnect();
      removeEventListener('resize', measure);
      back.removeEventListener('webglcontextlost', lose);
      // The browser only allows a few at once, and each run has another.
      back.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
      page.removeEventListener('pointermove', point);
      page.removeEventListener('click', click);
      page.style.cursor = '';
    };
  }, [hasCredits, tilt]);

  useEffect(() => {
    if (splash !== null && speed > 0) ring.current = { x: 0.9, y: 0.5, power: splash.power * speed, age: 0 };
  }, [splash, speed]);
  // Every render can have changed what is drawn.
  useEffect(() => wake.current());

  return (
    <>
      <canvas ref={canvas} className="water" aria-hidden="true" />
      {hasCredits ? (
        <div ref={names} className="water-names">
          {labels.map(({ id, bornAt, credit }) => (
            <a
              key={id}
              data-id={id}
              href={credit.address}
              target="_blank"
              rel="noopener"
              onClick={(event) => {
                if (event.detail > 0 && performance.now() - bornAt < ignoreLabelMs) event.preventDefault();
              }}
            >
              <span>
                <strong>{credit.work}</strong> {text(credit.kind)}: {credit.author}
              </span>
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}
