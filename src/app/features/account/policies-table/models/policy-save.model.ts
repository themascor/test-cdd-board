/**
 * How saving a policy ended (AC-POL-07, AC-POL-08): `saved`, or the way it failed. `numberTaken`
 * is a 409 (another policy has the number), `changedElsewhere` a 412 (the policy's version has
 * moved on); every other failure is `failed`. After a failure the table is as it was.
 */
export type PolicySaveOutcome = 'saved' | 'numberTaken' | 'changedElsewhere' | 'failed';
