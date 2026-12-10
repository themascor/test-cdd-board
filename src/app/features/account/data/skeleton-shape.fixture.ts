/** What a loading section's skeleton sketches: `rows` or `lines` (DEC-77), `null` when it shows none. */
export function skeletonShapeOf(root: ParentNode, name: string): 'rows' | 'lines' | null {
  const skeleton = root.querySelector(`[data-loading-section="${name}"] [data-skeleton]`);
  if (skeleton === null) return null;
  if (skeleton.querySelector('[data-skeleton-row]')) return 'rows';
  return skeleton.querySelector('[data-skeleton-line]') ? 'lines' : null;
}
