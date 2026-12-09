/**
 * The height in pixels of each section's slot, from the height of its Design Region crop in
 * `specs/spec.md` § 3 (AD-05). A deferred block's placeholder has the same height as its slot,
 * so the page doesn't shift when the block renders (AC-PERF-01).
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
