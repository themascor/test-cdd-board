/** The path of a URL: no query string, no fragment. */
export function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? '';
}
