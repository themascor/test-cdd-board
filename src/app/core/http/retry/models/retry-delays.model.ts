/** The inputs of the retry delay `min(maxDelayMs, baseDelayMs × 2^attempt) × Math.random()`. */
export interface RetryDelays {
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}
