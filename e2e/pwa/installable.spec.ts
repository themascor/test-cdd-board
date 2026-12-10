import { expect, test, type Page } from '@playwright/test';

import { waitForServiceWorkerControl } from './support';

// The colours of tokens.css: color.page and color.primary-strong.
const PAGE_COLOUR = '#121622';
const PRIMARY_STRONG: Pixel = [0x1e, 0x40, 0xaf];

type Pixel = [number, number, number];

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
}

/** Width and height from the IHDR chunk of a PNG: bytes 16 to 23. */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function readManifest(page: Page): Promise<Manifest> {
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).not.toBeNull();
  const response = await page.request.get(href ?? '');
  expect(response.ok()).toBe(true);
  return (await response.json()) as Manifest;
}

async function iconBytes(page: Page, src: string): Promise<Buffer> {
  const response = await page.request.get(src);
  expect(response.ok(), `${src} is served`).toBe(true);
  return response.body();
}

/** What the icon at `src` draws: its corner pixel and where its "UW" (white) pixels lie. */
interface IconRender {
  corner: [number, number, number, number];
  centre: [number, number, number, number];
  whiteBounds: { left: number; top: number; right: number; bottom: number } | null;
  size: number;
}

async function renderIcon(page: Page, src: string): Promise<IconRender> {
  return page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = image.naturalWidth;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) throw new Error('no 2d context');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, size, size);
    const at = (x: number, y: number): [number, number, number, number] => {
      const i = (y * size + x) * 4;
      return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0, data[i + 3] ?? 0];
    };
    let left = size;
    let top = size;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [r, g, b, a] = at(x, y);
        if (r > 200 && g > 200 && b > 200 && a > 200) {
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
      }
    }
    const whiteBounds = right < 0 ? null : { left, top, right, bottom };
    return { corner: at(0, 0), centre: at(size >> 1, size >> 1), whiteBounds, size };
  }, src);
}

test.describe('installable app (production build)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').first().waitFor();
  });

  test('AC-PWA-01 index.html links a manifest with the name, start URL, display and colours', async ({
    page,
  }) => {
    const manifest = await readManifest(page);

    expect(manifest).toMatchObject({
      name: 'Underwriting Workbench',
      short_name: 'Workbench',
      start_url: '/dashboard',
      display: 'standalone',
      theme_color: PAGE_COLOUR,
      background_color: PAGE_COLOUR,
    });
  });

  test('AC-PWA-01 the manifest lists PNG icons of 192 and 512 (any) and 512 (maskable) under /icons/, each really that size', async ({
    page,
  }) => {
    const manifest = await readManifest(page);
    const wanted = [
      { size: 192, purpose: 'any' },
      { size: 512, purpose: 'any' },
      { size: 512, purpose: 'maskable' },
    ];

    for (const { size, purpose } of wanted) {
      const icon = manifest.icons.find(
        (entry) =>
          entry.sizes === `${String(size)}x${String(size)}` && (entry.purpose ?? 'any') === purpose,
      );
      expect(icon, `${String(size)} ${purpose} icon`).toBeDefined();
      expect(icon?.type).toBe('image/png');
      expect(icon?.src.startsWith('/icons/')).toBe(true);
      expect(pngSize(await iconBytes(page, icon?.src ?? ''))).toEqual({
        width: size,
        height: size,
      });
    }
  });

  test('AC-PWA-02 the "any" icons are rounded UW monograms, the maskable one is full bleed with the UW inside the central 80 %', async ({
    page,
  }) => {
    const manifest = await readManifest(page);
    const src = (size: string, purpose: string): string =>
      manifest.icons.find((i) => i.sizes === size && (i.purpose ?? 'any') === purpose)?.src ?? '';

    for (const any of [src('192x192', 'any'), src('512x512', 'any')]) {
      const render = await renderIcon(page, any);
      expect(render.corner[3], `${any} has transparent rounded corners`).toBe(0);
      expect(render.centre.slice(0, 3)).not.toEqual(PRIMARY_STRONG);
      expect(render.whiteBounds, `${any} shows the UW`).not.toBeNull();
    }

    const maskable = await renderIcon(page, src('512x512', 'maskable'));
    expect(maskable.corner).toEqual([...PRIMARY_STRONG, 255]);
    const bounds = maskable.whiteBounds;
    expect(bounds, 'the maskable icon shows the UW').not.toBeNull();
    const margin = maskable.size * 0.1;
    expect(bounds?.left).toBeGreaterThanOrEqual(margin);
    expect(bounds?.top).toBeGreaterThanOrEqual(margin);
    expect(bounds?.right).toBeLessThanOrEqual(maskable.size - margin);
    expect(bounds?.bottom).toBeLessThanOrEqual(maskable.size - margin);
  });

  test('AC-PWA-02 the favicon holds 16, 32 and 48 px PNG renders and the page links it', async ({
    page,
  }) => {
    const href = await page.locator('link[rel~="icon"]').first().getAttribute('href');
    expect(href).toBe('favicon.ico');

    const bytes = await (await page.request.get('/favicon.ico')).body();
    // ICONDIR: reserved 0, type 1, then the image count; each ICONDIRENTRY is 16 bytes.
    expect([bytes.readUInt16LE(0), bytes.readUInt16LE(2)]).toEqual([0, 1]);
    const count = bytes.readUInt16LE(4);
    const sizes: number[] = [];
    for (let i = 0; i < count; i++) {
      const entry = 6 + i * 16;
      const width = bytes[entry] ?? 0;
      sizes.push(width === 0 ? 256 : width);
      const offset = bytes.readUInt32LE(entry + 12);
      expect(pngSize(bytes.subarray(offset)).width).toBe(sizes[i]);
    }
    expect(sizes).toEqual([16, 32, 48]);
  });

  test('AC-PWA-03 the document title is "Underwriting Workbench"', async ({ page }) => {
    await expect(page).toHaveTitle('Underwriting Workbench');
  });

  test('AC-PWA-04 the page carries the 180 px apple-touch-icon and the iOS and theme meta tags', async ({
    page,
  }) => {
    const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    expect(touch).not.toBeNull();
    expect(pngSize(await iconBytes(page, touch ?? ''))).toEqual({ width: 180, height: 180 });

    const meta = async (name: string): Promise<string | null> =>
      page.locator(`meta[name="${name}"]`).getAttribute('content');
    expect(await meta('apple-mobile-web-app-capable')).toBe('yes');
    expect(await meta('apple-mobile-web-app-title')).toBe('Workbench');
    expect(await meta('apple-mobile-web-app-status-bar-style')).toBe('black');
    expect(await meta('theme-color')).toBe(PAGE_COLOUR);
  });

  test('AC-PWA-05 Chrome reports no installability errors once the service worker controls the page', async ({
    page,
    context,
  }) => {
    await waitForServiceWorkerControl(page);
    // The manifest is fetched when the page loads; reload so Chrome evaluates it under control.
    await page.reload();
    await page.locator('h1').first().waitFor();

    const session = await context.newCDPSession(page);
    // An empty error list alone proves nothing before Chrome has found the manifest.
    await expect
      .poll(async () => {
        const { url } = (await session.send('Page.getAppManifest')) as { url: string };
        return url;
      })
      .toMatch(/\.webmanifest$/);
    const { installabilityErrors } = (await session.send('Page.getInstallabilityErrors')) as {
      installabilityErrors: { errorId: string }[];
    };

    expect(installabilityErrors).toEqual([]);
  });
});
