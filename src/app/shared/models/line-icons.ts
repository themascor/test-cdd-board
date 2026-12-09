/**
 * The icon file (a name under `public/assets/icons/`) that shows each line of business: the ten
 * lines of the Spec's Domain terms, spelled as the Mock API's `lob`.
 * The designs draw icons for the first five lines. For the other five, AD-02 picks the drawn
 * icon closest in meaning: people for directors and officers, the database for cyber risk,
 * the person in a shield for patients, and the shield for the remaining liability covers.
 */
export const LINE_ICONS = {
  'Marine Cargo': 'line-marine-cargo',
  'General Liability': 'line-general-liability',
  'Workers Comp': 'line-workers-comp',
  Property: 'line-property',
  Umbrella: 'line-umbrella',
  'D&O Liability': 'nav-brokers',
  'Cyber Liability': 'nav-accounts',
  'Medical Malpractice': 'line-workers-comp',
  'Environmental Liability': 'line-general-liability',
  'Product Liability': 'line-general-liability',
} as const;
