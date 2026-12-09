import type { PolicyStatusFilter } from '../../../models/policy-row.model';

/** One column of the table: its header's translation key and its width as a share of the table. */
export interface PoliciesColumn {
  readonly id: string;
  readonly labelKey: string;
  /** Tailwind classes for the column's width, written out in full so Tailwind finds them. */
  readonly widthClass: string;
}

/** One choice of the Status select: its value (`null` is "All") and the translation key of its label. */
export interface StatusChoice {
  readonly value: PolicyStatusFilter | null;
  readonly labelKey: string;
}

/** Translated labels by translation key. */
export type LabelsByKey = Readonly<Record<string, string | undefined>>;
