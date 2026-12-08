/// <reference types="node" />
import { readdirSync } from 'node:fs';

import { LINE_ICONS } from './line-icons';

// The Spec's Domain terms, § 4.
const LINES_OF_BUSINESS = [
  'Marine Cargo',
  'General Liability',
  'Workers Comp',
  'Property',
  'Umbrella',
  'D&O Liability',
  'Cyber Liability',
  'Medical Malpractice',
  'Environmental Liability',
  'Product Liability',
];

const lineIcons: Readonly<Record<string, string>> = LINE_ICONS;
const iconFiles = readdirSync('public/assets/icons').map((file) => file.replace(/\.svg$/, ''));

describe('LINE_ICONS', () => {
  it('AC-ARCH-05 names an existing icon file for each of the ten lines of business', () => {
    expect(LINES_OF_BUSINESS).toHaveLength(10);
    for (const line of LINES_OF_BUSINESS) {
      expect(iconFiles, `icon for ${line}`).toContain(lineIcons[line]);
    }
  });

  it('AC-ARCH-05 shows the five lines the designs draw with their own icons', () => {
    expect(LINE_ICONS['Marine Cargo']).toBe('line-marine-cargo');
    expect(LINE_ICONS['General Liability']).toBe('line-general-liability');
    expect(LINE_ICONS['Workers Comp']).toBe('line-workers-comp');
    expect(LINE_ICONS.Property).toBe('line-property');
    expect(LINE_ICONS.Umbrella).toBe('line-umbrella');
  });
});
