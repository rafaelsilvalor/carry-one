/** Each digit in a cell of one width, because the font of a theme may have no tabular digits. */
export function Digits({ children }: { children: string }) {
  return (
    <>
      <span className="digits" aria-hidden="true">
        {[...children].map((character, i) => (/\d/.test(character) ? <i key={i}>{character}</i> : character))}
      </span>
      <span className="sr-only">{children}</span>
    </>
  );
}
