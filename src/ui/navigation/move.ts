import { nearest, type Direction } from './nearest';

const pressable = 'button, input, select, a[href], [role="slider"]';

/** Where the marks can go: the open dialog, the help over a run, or the screen. None while a question is open. */
function scopeOf(): Element | null {
  const over = openDialog() ?? document.querySelector('.run-help');
  return over ?? document.querySelector('main:not(.run)');
}

/** One can be over another. What is over the page comes last in it. */
const openDialog = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);

/** Moves the mark, or changes the value of what has it. False when there was nothing to do on that side. */
export function move(direction: Direction): boolean {
  const scope = scopeOf();
  if (scope === null) return false;
  const all = [...scope.querySelectorAll<HTMLElement>(pressable)].filter(isReachable);
  const from = all.find((element) => element === document.activeElement);
  // After a click on nothing, the first press only shows where the mark is.
  if (from === undefined) return mark(all.find((element) => element.matches('.play, [data-marked] > .menu-mark')) ?? all.find(isChecked) ?? all[0]);
  if ((direction === 'left' || direction === 'right') && step(from, direction === 'right' ? 1 : -1)) return true;

  // A list that wraps in lines goes one by one, or a menu that uses the sides would hide the one beside it.
  const list = from.closest('[data-one-by-one]');
  if (list !== null && (direction === 'up' || direction === 'down')) {
    const items = all.filter((element) => list.contains(element));
    const next = items[items.indexOf(from) + (direction === 'down' ? 1 : -1)];
    if (next !== undefined) return mark(next);
  }
  // A map moves inside itself. Here it is only left.
  const own = list ?? from.closest('[data-own-arrows]');
  const others = all.filter((element) => element !== from && !own?.contains(element) && !isPassedBy(element, from, direction));
  const found = others[nearest(boxOf(from), others.map(boxOf), direction) ?? -1];
  if (found === undefined) return false;
  const nextList = found.closest('[data-one-by-one]');
  if (nextList !== null) {
    // By its first one, or by its last one from below, so the next presses pass by all of them.
    const items = all.filter((element) => nextList.contains(element));
    return mark(items.at(direction === 'up' ? -1 : 0));
  }
  return mark(entryOf(found, from, all, direction));
}

/**
 * The actions stay at the foot of the window while the rest scrolls behind them. So what is behind can look like it
 * comes after, and here the order of the page decides.
 */
function isPassedBy(element: HTMLElement, from: HTMLElement, direction: Direction): boolean {
  if (from.closest('.screen-actions') === null || (direction !== 'up' && direction !== 'down')) return false;
  const isAfter = (from.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  return isAfter === (direction === 'up');
}

/** Coming from outside, a group is entered by what is chosen in it, if that is on the way. */
function entryOf(found: HTMLElement, from: HTMLElement, all: readonly HTMLElement[], direction: Direction): HTMLElement {
  if (!isRadio(found) || (isRadio(from) && from.name === found.name)) return found;
  const chosen = all.find((element) => isRadio(element) && element.name === found.name && element.checked);
  return chosen !== undefined && nearest(boxOf(from), [boxOf(chosen)], direction) === 0 ? chosen : found;
}

/** In a group, the one with the mark is the chosen one, as with the arrows of the browser. */
function mark(element: HTMLElement | undefined): boolean {
  if (element === undefined) return false;
  // After the mouse, the browser would hide the mark from who goes on with the pad.
  const options: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: true };
  element.focus(options);
  if (isRadio(element) && !element.checked) element.click();
  (element.closest('label') ?? element).scrollIntoView({ block: 'nearest' });
  return true;
}

/** A menu or a slider, one value to the side. At its end it stays, and still uses the key. */
function step(element: HTMLElement, by: 1 | -1): boolean {
  if (element instanceof HTMLSelectElement) {
    const next = element.selectedIndex + by;
    if (next >= 0 && next < element.options.length) choose(element, next);
    return true;
  }
  if (!(element instanceof HTMLInputElement) || element.type !== 'range') return false;
  if (by === 1) element.stepUp();
  else element.stepDown();
  element.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

function choose(select: HTMLSelectElement, index: number): void {
  select.selectedIndex = index;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

/** What A does. A menu goes to its next value, because a page cannot open it by itself. */
export function press(element: Element | null): void {
  if (element instanceof HTMLSelectElement) choose(element, (element.selectedIndex + 1) % element.options.length);
  else if (element instanceof HTMLElement && element !== document.body) element.click();
  else move('down');
}

/** Closes the dialog or goes to the screen before. */
export function goBack(): boolean {
  const dialog = openDialog();
  if (dialog !== undefined) {
    dialog.close();
    return true;
  }
  const back = document.querySelector<HTMLElement>('main [data-back]');
  back?.click();
  return back !== null;
}

const isRadio = (element: HTMLElement): element is HTMLInputElement => element instanceof HTMLInputElement && element.type === 'radio';
const isChecked = (element: HTMLElement) => isRadio(element) && element.checked;

function isReachable(element: HTMLElement): boolean {
  if (element.matches(':disabled') || element.closest('[inert]') !== null || element.closest('.water-names') !== null || element.tabIndex < 0) return false;
  const { left, right } = boxOf(element);
  return right > left && element.checkVisibility({ visibilityProperty: true });
}

/** Of the whole row, because the browser's own mark is hidden or small. */
function boxOf(element: HTMLElement): DOMRect {
  return ((element instanceof HTMLInputElement && element.closest('label')) || element).getBoundingClientRect();
}
