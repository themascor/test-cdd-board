/** The header that carries the resource's current version on a write (AC-DATA-07). */
export const IF_MATCH_HEADER = 'If-Match';

/** The methods that send `If-Match` (AC-DATA-07). */
export const IF_MATCH_METHODS: readonly string[] = ['PUT', 'PATCH', 'DELETE'];
