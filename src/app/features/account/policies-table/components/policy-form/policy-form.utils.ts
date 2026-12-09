import type { SelectOption } from '@shared/components/select/models/select.model';

/** A select option whose value is its own label. */
export function toOption(value: string): SelectOption<string> {
  return { value, label: value };
}
