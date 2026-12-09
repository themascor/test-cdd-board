import type { Account, Policy } from '../../../api/generated';

/** Maritime Logistics Corp as the Mock API's seed has it: the account of the design (D-ACCT.account-header). */
export const MARITIME_LOGISTICS: Account = {
  id: 3,
  name: 'Maritime Logistics Corp',
  segment: 'Shipping/Logistics',
  status: 'Active',
  owner: 1,
  line: 'Marine Cargo',
  broker: 'Marsh McLennan',
  renewalDate: '2025-09-05',
  premium: 875000,
  ratedPremium: 920000,
  lossRatio: 25,
  appetite: 'High',
  triage: 182,
  winnability: 'Very Strong',
  address: { line1: '425 Harbor Boulevard, Suite 300', line2: 'Seattle, WA 98104' },
  accountNumber: '54383',
  underwriter: 'Kate Johnson',
  logoUrl: '/assets/images/maritime-logistics-logo.png',
  stage: 'Issue',
  compliance: [{ id: 1, label: 'KYC verification', done: true }],
  metrics: {
    lossRatioTarget: 42,
    premiumGrowthPct: 12.4,
    writtenPremium: 123000000,
    premiumTarget: 150000000,
  },
};

/** A policy of Maritime Logistics Corp, as the seed has it. */
export const MARINE_CARGO_POLICY: Policy = {
  id: 1,
  accountId: 3,
  policyNo: '17030212',
  lob: 'Marine Cargo',
  status: 'Active',
  effective: '2026-06-30',
  expiration: '2027-06-30',
  premium: 625000,
  expiringPremium: 605000,
  expiringTech: 587500,
  renewalToTech: 610000,
  renewalTech: 620000,
  lossRatio: 22,
  version: 1,
};
