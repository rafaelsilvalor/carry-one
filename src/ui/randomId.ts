/** Not randomUUID, which only exists on https and localhost: a phone may open the game by its address. */
export function randomId(words: number): string {
  return crypto.getRandomValues(new Uint32Array(words)).join('-');
}
