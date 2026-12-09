/** One line of business's share of the account's total policy premium. */
export interface ExposureShare {
  /** The line of business, as the policy's `lob`: `Marine Cargo`. */
  line: string;
  /** The share of the total premium, 0 to 100, unrounded. */
  share: number;
}
