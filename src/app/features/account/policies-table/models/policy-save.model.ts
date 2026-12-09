/**
 * How saving a policy ended: `saved`, or the way it failed. `numberTaken`
 * is a 409 (another policy has the number), `changedElsewhere` a 412 (the policy's version has
 * moved on); every other failure is `failed`. After a failure the table is as it was.
 */
export type PolicySaveOutcome = 'saved' | 'numberTaken' | 'changedElsewhere' | 'failed';
