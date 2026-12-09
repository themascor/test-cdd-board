/** What the delete dialog receives when it is opened (AC-MANAGE-12). */
export interface DeleteAccountDialogData {
  /** The name of the account to delete, which the title carries. */
  readonly accountName: string;
}

/** What the dialog closes with: `true` when the person confirmed the delete. */
export type DeleteAccountDialogResult = boolean;
