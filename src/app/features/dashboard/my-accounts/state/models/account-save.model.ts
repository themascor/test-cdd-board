/**
 * How saving an account ended (AC-MANAGE-09, AC-MANAGE-10, AC-MANAGE-11): `saved`, or the way it
 * failed. `numberTaken` is a 409 (another account has the number), `changedElsewhere` a 412 (the
 * account's version has moved on), `invalid` a 400 whose `fields` hold the server's message for
 * each field it refused, by the field's name in the request (`address.line1` for an address line);
 * every other failure is `failed`. After a failure the table is as it was.
 */
export type AccountSaveOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'numberTaken' }
  | { readonly kind: 'changedElsewhere' }
  | { readonly kind: 'invalid'; readonly fields: Readonly<Record<string, string>> }
  | { readonly kind: 'failed' };
