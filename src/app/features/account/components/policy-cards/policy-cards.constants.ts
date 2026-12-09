/** The section's final height in pixels (D-ACCT.policy-cards), so loading doesn't shift the page. */
export const SECTION_HEIGHT_PX = 240;

/** The colour each icon is drawn in, from the designs' five line icons (`D-ACCT.policy-cards`). */
export const ICON_TONES: Readonly<Record<string, string>> = {
  'line-marine-cargo': 'text-primary',
  'line-general-liability': 'text-success',
  'line-workers-comp': 'text-accent-violet',
  'line-property': 'text-warning',
  'line-umbrella': 'text-danger',
  // The lines the designs draw no icon for borrow one (AD-02), in the colour of the line it stands for.
  'nav-brokers': 'text-primary',
  'nav-accounts': 'text-primary',
};

/** The tone of an icon the designs don't colour: the main text colour. */
export const DEFAULT_TONE = 'text-text';
