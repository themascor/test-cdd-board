// The section-overlap check behind `checkSections` (AC-TEST-07, DEC-63, AD-36, AD-39). The page
// side measures each marked section's box: the union of the border boxes of the section's element
// and its visible descendants, each cut to the scroll containers between it and the section. The
// test side reports the sections whose boxes intersect.

import { type Page } from '@playwright/test';

import { type Box } from './card-check';
import { revealDeferredSections } from './page-checks';

/** One section's box, in document pixels. */
export interface SectionBox {
  /** The section's name, from its `data-section` attribute. */
  name: string;
  box: Box;
}

/** A viewport size at which no two sections may overlap. */
interface Size {
  width: number;
  height: number;
}

/** The widths of AC-TEST-07 at 1080 px high (DEC-65), then the iPad sizes in both orientations. */
const SECTION_SIZES: readonly Size[] = [
  { width: 768, height: 1080 },
  { width: 1024, height: 1080 },
  { width: 1280, height: 1080 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1080 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 1366 },
  { width: 1180, height: 820 },
  { width: 1366, height: 1024 },
];

/** Two boxes overlap when they intersect by more than this many px, both horizontally and vertically (DEC-63). */
const OVERLAP_TOLERANCE_PX = 1;

const SECTION_SELECTOR = '[data-check="section"]';

/**
 * Fails when the boxes of two sections (elements marked `data-check="section"`, AD-36) intersect
 * by more than 1 px both ways, at each of SECTION_SIZES, once every deferred section has rendered.
 * The message names the page, the viewport size and the two sections. Also fails when the page has
 * fewer than two marked sections. The page must already be open.
 */
export async function checkSections(page: Page, path: string): Promise<void> {
  await revealDeferredSections(page);
  const marked = await page.locator(SECTION_SELECTOR).count();
  if (marked < 2) {
    throw new Error(
      `${path} has ${String(marked)} marked section(s) (data-check="section"), fewer than two`,
    );
  }
  for (const size of SECTION_SIZES) {
    await page.setViewportSize(size);
    await revealDeferredSections(page);
    const overlaps = findOverlaps(await page.evaluate<SectionBox[]>(collectSectionBoxesSource()));
    if (overlaps.length > 0) {
      throw new Error(
        `${path} has overlapping sections at ${String(size.width)}×${String(size.height)} px:\n  ${overlaps.join('\n  ')}`,
      );
    }
  }
}

/** One line per pair of sections whose boxes intersect by more than 1 px both ways. */
function findOverlaps(sections: SectionBox[]): string[] {
  const overlaps: string[] = [];
  sections.forEach((first, index) => {
    for (const second of sections.slice(index + 1)) {
      const across =
        Math.min(first.box.right, second.box.right) - Math.max(first.box.left, second.box.left);
      const down =
        Math.min(first.box.bottom, second.box.bottom) - Math.max(first.box.top, second.box.top);
      if (across > OVERLAP_TOLERANCE_PX && down > OVERLAP_TOLERANCE_PX) {
        overlaps.push(
          `section "${first.name}" overlaps section "${second.name}" by ${across.toFixed(1)} px across, ${down.toFixed(1)} px down`,
        );
      }
    }
  });
  return overlaps;
}

/** The expression `page.evaluate` runs: the page-side functions, then `collectSectionBoxes()`. */
function collectSectionBoxesSource(): string {
  const declarations = [
    boxOf,
    intersect,
    merge,
    clipBox,
    clipsContent,
    ownBox,
    unionOf,
    sectionBoxOf,
  ].map(String);
  const constants = [`const SECTION_SELECTOR = ${JSON.stringify(SECTION_SELECTOR)};`];
  // Two animation frames let layout that follows a resize (breakpoint signals) settle first.
  const settle =
    'await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));';
  return `(async () => {\n${[...constants, ...declarations].join('\n')}\n${settle}\nreturn (${String(collectSectionBoxes)})();\n})()`;
}

// Everything below runs in the page, and is sent to it as source: each function uses only the
// others and the constants `collectSectionBoxesSource` declares. Boxes are in document pixels, so
// a section measured after scrolling still compares with the others.

function boxOf(rect: DOMRect): Box {
  return {
    left: rect.left + window.scrollX,
    top: rect.top + window.scrollY,
    right: rect.right + window.scrollX,
    bottom: rect.bottom + window.scrollY,
  };
}

function intersect(a: Box, b: Box): Box {
  return {
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  };
}

/** The smallest box holding both; `null` stands for no box. */
function merge(a: Box | null, b: Box | null): Box | null {
  if (!a || !b) return a ?? b;
  return {
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

/** The part of `element` that shows its content: its padding box (an SVG's own box). */
function clipBox(element: Element): Box {
  const outer = boxOf(element.getBoundingClientRect());
  if (!(element instanceof HTMLElement)) return outer;
  const left = outer.left + element.clientLeft;
  const top = outer.top + element.clientTop;
  return { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
}

/** Whether `element` cuts off what its descendants paint outside its padding box. */
function clipsContent(style: CSSStyleDeclaration): boolean {
  if (style.display === 'inline' || style.display === 'contents') return false;
  return style.overflowX !== 'visible' || style.overflowY !== 'visible';
}

/** The border box of `element` itself, cut to `clips`; `null` when it paints nothing. */
function ownBox(element: Element, style: CSSStyleDeclaration, clips: Box[]): Box | null {
  const rect = element.getBoundingClientRect();
  if (style.visibility !== 'visible' || rect.width === 0 || rect.height === 0) return null;
  const visible = clips.reduce(intersect, boxOf(rect));
  return visible.right > visible.left && visible.bottom > visible.top ? visible : null;
}

/**
 * The union of the boxes of `element` and its descendants that paint something, each cut to
 * `clips`. A descendant is cut by every clipping ancestor below the section, whatever its
 * position: a `position: fixed` descendant, or an absolutely positioned one whose containing
 * block lies outside the clipping ancestor, is cut too, though CSS would not.
 */
function unionOf(element: Element, clips: Box[]): Box | null {
  const style = getComputedStyle(element);
  if (style.display === 'none') return null;
  const inner = clipsContent(style) ? [...clips, clipBox(element)] : clips;
  let union = ownBox(element, style, clips);
  for (const child of element.children) union = merge(union, unionOf(child, inner));
  return union;
}

/** The box of a section: its own box and its descendants', which the section itself never cuts (DEC-62, DEC-63). */
function sectionBoxOf(section: Element): Box | null {
  let union = ownBox(section, getComputedStyle(section), []);
  for (const child of section.children) union = merge(union, unionOf(child, []));
  return union;
}

function collectSectionBoxes(): SectionBox[] {
  const sections: SectionBox[] = [];
  for (const element of document.querySelectorAll(SECTION_SELECTOR)) {
    const box = sectionBoxOf(element);
    if (box) sections.push({ name: element.getAttribute('data-section') ?? 'unnamed', box });
  }
  return sections;
}
