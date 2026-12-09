import { expect, test } from '@playwright/test';

import { expectCssVariable } from './support/tokens';

test('the default route shows the Not built page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Not built yet' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Dashboard', { exact: true })).toBeVisible();
});

// One row per token in the Spec's Design tokens table (specs/spec.md § 3.1).
const tokens: readonly (readonly [token: string, name: string, value: string])[] = [
  ['color.page', '--color-page', '#121622'],
  ['color.glow', '--color-glow', '#5A89D7'],
  ['color.shade', '--color-shade', '#07090D'],
  ['color.surface', '--color-surface', '#1E2233'],
  ['color.surface-raised', '--color-surface-raised', '#252A3D'],
  ['color.surface-sunken', '--color-surface-sunken', '#0C0F17'],
  ['color.row-active', '--color-row-active', '#232838'],
  ['color.border', '--color-border', '#313B54'],
  ['color.divider', '--color-divider', '#293245'],
  ['color.track', '--color-track', '#313853'],
  ['color.primary', '--color-primary', '#3B82F6'],
  ['color.primary-strong', '--color-primary-strong', '#1E40AF'],
  ['color.text', '--color-text', '#E5E7EB'],
  ['color.text-muted', '--color-text-muted', '#94A3B8'],
  ['color.text-subtle', '--color-text-subtle', '#8A8B98'],
  ['color.text-tab', '--color-text-tab', '#C5CAD3'],
  ['color.text-on-primary', '--color-text-on-primary', '#FFFFFF'],
  ['color.text-on-success', '--color-text-on-success', '#1D2125'],
  ['color.placeholder', '--color-placeholder', '#596275'],
  ['color.success', '--color-success', '#3BB979'],
  ['color.warning', '--color-warning', '#FDD261'],
  ['color.danger', '--color-danger', '#B93B3B'],
  ['color.gauge-danger', '--color-gauge-danger', '#CC0101'],
  ['color.accent-violet', '--color-accent-violet', '#6A3BF6'],
  ['radius.card', '--radius-card', '24px'],
  ['radius.nav-tab', '--radius-nav-tab', '24px'],
  ['radius.inner-card', '--radius-inner-card', '30px'],
  ['radius.button', '--radius-button', '20px'],
  ['radius.button-large', '--radius-button-large', '29px'],
  ['radius.wq-tab', '--radius-wq-tab', '16px'],
  ['radius.toolbar', '--radius-toolbar', '14px'],
  ['radius.pill', '--radius-pill', '12px'],
  ['radius.side-nav', '--radius-side-nav', '12px'],
  ['layout.content-width', '--layout-content-width', '1657px'],
  ['layout.content-x', '--layout-content-x', '137px'],
  ['layout.nav-tab-height', '--layout-nav-tab-height', '48px'],
  ['font.family', '--font-family', 'Manrope'],
];

for (const [token, name, value] of tokens) {
  test(`token ${token} is ${name}: ${value} in tokens.css`, async ({ page }) => {
    await page.goto('/');
    await expectCssVariable(page, name, value);
  });
}
