/** The steps of an account's life, in order; `stage` names the last one completed (DEC-23). */
export const ACCOUNT_STEPS = [
  { id: 'submitted', stage: 'Submitted', labelKey: 'account.accountStatus.steps.submitted' },
  { id: 'review', stage: 'Review', labelKey: 'account.accountStatus.steps.review' },
  { id: 'quote', stage: 'Quote', labelKey: 'account.accountStatus.steps.quote' },
  { id: 'bind', stage: 'Bind', labelKey: 'account.accountStatus.steps.bind' },
  { id: 'issue', stage: 'Issue', labelKey: 'account.accountStatus.steps.issue' },
  { id: 'renew', stage: 'Renew', labelKey: 'account.accountStatus.steps.renew' },
] as const;
