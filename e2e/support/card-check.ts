// The card check behind `checkCards` (AC-TEST-05, DEC-52, AD-28). The page side collects, for each
// text and icon inside a card marked `data-check="card"`, its box, its card's box and the boxes of
// the clipping ancestors between them; the test side cuts the box to those clips and reports what
// still extends past the card.

/** A rectangle in viewport pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One text or icon inside a card, as the page side measured it. */
export interface CardItem {
  kind: 'text' | 'icon';
  /** The text itself, or the icon's element. */
  label: string;
  /** The card that holds it, named by its element and its component. */
  card: string;
  box: Box;
  cardBox: Box;
  /** The padding boxes of the ancestors between the item and the card that clip their content. */
  clips: Box[];
}

/** An item may extend this far past its card's border box (sub-pixel layout). */
export const CARD_TOLERANCE_PX = 1;

const MAX_LABEL_LENGTH = 60;

const CARD_SELECTOR = '[data-check="card"]';

/** Overlays (menus, dialogs, toasts) aren't checked (DEC-52). */
const OVERLAY_SELECTOR = '.cdk-overlay-container';

/** The expression `page.evaluate` runs: the page-side functions, then `collectCardItems()`. */
export function collectCardItemsSource(): string {
  const declarations = [boxOf, describe, titleOf, clipBox, clipsBetween, isShown, textBoxes].map(
    String,
  );
  const constants = [
    `const CARD_SELECTOR = ${JSON.stringify(CARD_SELECTOR)};`,
    `const OVERLAY_SELECTOR = ${JSON.stringify(OVERLAY_SELECTOR)};`,
    `const MAX_LABEL_LENGTH = ${String(MAX_LABEL_LENGTH)};`,
  ];
  return `(() => {\n${[...constants, ...declarations].join('\n')}\nreturn (${String(collectCardItems)})();\n})()`;
}

/** One line per item whose visible box extends past its card's border box. */
export function findOverflows(items: CardItem[]): string[] {
  const offenders: string[] = [];
  for (const item of items) {
    const visible = item.clips.reduce(intersect, item.box);
    if (visible.right <= visible.left || visible.bottom <= visible.top) continue;
    const sides = overflowingSides(visible, item.cardBox);
    if (sides.length > 0) {
      offenders.push(
        `card ${item.card}: ${item.kind} "${item.label}" extends past its ${sides.join(', ')}`,
      );
    }
  }
  return offenders;
}

function intersect(a: Box, b: Box): Box {
  return {
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  };
}

function overflowingSides(box: Box, card: Box): string[] {
  const sides: string[] = [];
  const over = (px: number): boolean => px > CARD_TOLERANCE_PX;
  if (over(card.left - box.left))
    sides.push(`left edge by ${(card.left - box.left).toFixed(1)} px`);
  if (over(box.right - card.right))
    sides.push(`right edge by ${(box.right - card.right).toFixed(1)} px`);
  if (over(card.top - box.top)) sides.push(`top edge by ${(card.top - box.top).toFixed(1)} px`);
  if (over(box.bottom - card.bottom))
    sides.push(`bottom edge by ${(box.bottom - card.bottom).toFixed(1)} px`);
  return sides;
}

// Everything below runs in the page, and is sent to it as source: each function uses only the
// others and the constants `collectCardItemsSource` declares.

function boxOf(rect: DOMRect): Box {
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

/** `<section class="…"> in <app-work-queue>`: the element and the component that renders it. */
function describe(element: Element): string {
  let component: Element | null = element;
  while (component && !component.tagName.includes('-')) component = component.parentElement;
  const where = component ? ` in <${component.tagName.toLowerCase()}>` : '';
  const classes = (element.getAttribute('class') ?? '').slice(0, MAX_LABEL_LENGTH);
  return `<${element.tagName.toLowerCase()} class="${classes}">${where}`;
}

/** ` titled "Work Queue"`: the card's first heading, which tells two cards of one component apart. */
function titleOf(card: Element): string {
  const title = card.querySelector('h1, h2, h3, h4')?.textContent.trim();
  return title ? ` titled "${title.slice(0, MAX_LABEL_LENGTH)}"` : '';
}

/** The part of `element` that shows its content: its padding box (an SVG's own box). */
function clipBox(element: Element): Box {
  const rect = element.getBoundingClientRect();
  if (!(element instanceof HTMLElement)) return boxOf(rect);
  const left = rect.left + element.clientLeft;
  const top = rect.top + element.clientTop;
  return { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
}

/** The clip boxes of the ancestors from `start` up to, not including, `card`. */
function clipsBetween(start: Element | null, card: Element): Box[] {
  const clips: Box[] = [];
  for (let el = start; el && el !== card; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.overflowX !== 'visible' || style.overflowY !== 'visible') clips.push(clipBox(el));
  }
  return clips;
}

/** Whether `element` is rendered, is not hidden, and is not part of an overlay. */
function isShown(element: Element | null): boolean {
  if (!element || element.closest(OVERLAY_SELECTOR)) return false;
  const style = getComputedStyle(element);
  return style.visibility === 'visible' && style.display !== 'none';
}

/** The text nodes of `card` that belong to it and not to a card inside it, with their elements. */
function textBoxes(card: Element): { text: string; element: Element; box: Box }[] {
  const found: { text: string; element: Element; box: Box }[] = [];
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? '').trim();
    const element = node.parentElement;
    if (!text || !element || !isShown(element)) continue;
    if (element.closest(CARD_SELECTOR) !== card) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) found.push({ text, element, box: boxOf(rect) });
  }
  return found;
}

function collectCardItems(): CardItem[] {
  const items: CardItem[] = [];
  for (const card of document.querySelectorAll(CARD_SELECTOR)) {
    const cardBox = boxOf(card.getBoundingClientRect());
    if (!isShown(card)) continue;
    const name = describe(card) + titleOf(card);
    for (const { text, element, box } of textBoxes(card)) {
      const label = text.slice(0, MAX_LABEL_LENGTH);
      items.push({
        kind: 'text',
        label,
        card: name,
        box,
        cardBox,
        clips: clipsBetween(element, card),
      });
    }
    for (const icon of card.querySelectorAll('svg')) {
      if (icon.parentElement?.closest('svg') || icon.closest(CARD_SELECTOR) !== card) continue;
      if (!isShown(icon.parentElement)) continue;
      const box = boxOf(icon.getBoundingClientRect());
      const label = describe(icon);
      items.push({
        kind: 'icon',
        label,
        card: name,
        box,
        cardBox,
        clips: clipsBetween(icon.parentElement, card),
      });
    }
  }
  return items;
}
