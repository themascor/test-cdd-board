/** What the signed-in user may do: an underwriter edits policies, a viewer only reads (DEC-09). */
export type Role = 'underwriter' | 'viewer';

/** The slice of `Storage` the role store uses, so a test hands it a fake. */
export interface RoleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
