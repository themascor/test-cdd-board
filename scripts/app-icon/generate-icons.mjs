// Generates the app icons from scripts/app-icon/app-icon.svg (AD-35).
//
//   node scripts/app-icon/generate-icons.mjs
//
// It reads color.primary-strong and color.text-on-primary from src/styles/tokens.css, loads
// Manrope 800 from @fontsource/manrope, renders the source in Playwright's Chromium and writes:
//   public/icons/icon-192.png, icon-512.png     rounded corners, transparent outside (purpose any)
//   public/icons/icon-maskable-512.png          full bleed (purpose maskable)
//   public/icons/apple-touch-icon.png           180 px, full bleed (iOS rounds it itself)
//   public/favicon.ico                          16, 32 and 48 px renders, rounded, as PNG entries
// The outputs are committed; run this again only when the source or a colour token changes.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const path = (relative) => fileURLToPath(new URL(relative, new URL('../../', import.meta.url)));

/** The value of a custom property in tokens.css. */
function readToken(css, name) {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(css);
  if (match === null) throw new Error(`generate-icons: --${name} is not in src/styles/tokens.css`);
  return match[1];
}

/** Packs PNG renders into an ICO: an ICONDIR, one 16-byte ICONDIRENTRY per image, the PNGs. */
function packIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = header.length + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
}

const tokens = readFileSync(path('src/styles/tokens.css'), 'utf8');
const background = readToken(tokens, 'color-primary-strong');
const foreground = readToken(tokens, 'color-text-on-primary');
const svg = readFileSync(path('scripts/app-icon/app-icon.svg'), 'utf8');
const font = readFileSync(
  path('node_modules/@fontsource/manrope/files/manrope-latin-800-normal.woff2'),
).toString('base64');

const ROUNDED_RADIUS = '112px';

const browser = await chromium.launch();
try {
  const page = await browser.newPage();

  /** Renders the source at `size` px; `rounded` false is full bleed. */
  async function render(size, rounded) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html>
      <style>
        @font-face {
          font-family: 'Manrope Icon';
          font-weight: 800;
          src: url(data:font/woff2;base64,${font}) format('woff2');
        }
        html, body { margin: 0; background: transparent; }
        svg { display: block; width: ${size}px; height: ${size}px;
          --icon-bg: ${background}; --icon-fg: ${foreground};
          --icon-radius: ${rounded ? ROUNDED_RADIUS : '0px'}; }
      </style>
      ${svg}`);
    const loaded = await page.evaluate(async () => {
      await document.fonts.load("800 220px 'Manrope Icon'", 'UW');
      return document.fonts.check("800 220px 'Manrope Icon'", 'UW');
    });
    if (!loaded) throw new Error('generate-icons: Manrope 800 did not load');
    return page.screenshot({ omitBackground: true, type: 'png' });
  }

  mkdirSync(path('public/icons'), { recursive: true });
  writeFileSync(path('public/icons/icon-192.png'), await render(192, true));
  writeFileSync(path('public/icons/icon-512.png'), await render(512, true));
  writeFileSync(path('public/icons/icon-maskable-512.png'), await render(512, false));
  writeFileSync(path('public/icons/apple-touch-icon.png'), await render(180, false));

  const favicons = [];
  for (const size of [16, 32, 48]) favicons.push({ size, png: await render(size, true) });
  writeFileSync(path('public/favicon.ico'), packIco(favicons));
  process.stdout.write(`generate-icons: wrote the icons in ${root}public\n`);
} finally {
  await browser.close();
}
