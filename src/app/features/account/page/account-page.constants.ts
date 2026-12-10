/**
 * The design height in pixels of each section's slot, from the height of its Design Region crop in
 * `specs/spec.md` § 3. It is the slot's `min-height`, never its `height` (AC-UI-17, AD-32): a
 * section grows with its content. A deferred block's placeholder takes the same value as its
 * `height` (AC-PERF-06), so the page doesn't jump when the block renders.
 */
export const SLOT_HEIGHTS_PX = {
  needsAttention: 164,
  performanceMetrics: 312,
  policyCards: 240,
  accountStatus: 225,
  compliance: 225,
  accountDetails: 1138,
  communication: 818,
  policiesTable: 553,
} as const;
