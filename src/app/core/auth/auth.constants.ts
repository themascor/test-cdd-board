import type { Role } from './models/role.model';

/** Every role, as the avatar menu lists them (DEC-09). */
export const ROLES: readonly Role[] = ['underwriter', 'viewer'];

/** The role a new visitor has (DEC-09). */
export const DEFAULT_ROLE: Role = 'underwriter';

/** The `localStorage` key the role is kept under (DEC-09). */
export const ROLE_STORAGE_KEY = 'cdd-board.role';
