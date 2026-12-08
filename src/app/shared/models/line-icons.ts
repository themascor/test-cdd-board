/** The ten lines of business of the Spec's Domain terms, spelled as the Mock API's `lob`. */
export const LINES_OF_BUSINESS = [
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
] as const;

export type LineOfBusiness = (typeof LINES_OF_BUSINESS)[number];

/** The icon file (a name under `public/assets/icons/`) that shows each line of business. */
export const LINE_ICONS = {} as Record<LineOfBusiness, string>;
