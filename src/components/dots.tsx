/**
 * a line's last word, then three dots that hop one after another (.hop in
 * globals.css; still with motion turned down). the word comes along so the
 * dots never wrap on their own, and a screen reader hears a plain "..." once
 */
export function TrailingDots({
  word,
  className,
}: {
  word: string;
  className?: string;
}) {
  return (
    <span className={className ? `${className} trail` : "trail"}>
      <span className="tx">{word}</span>
      <span className="sr-only">...</span>
      <span className="tx hop" aria-hidden="true">
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </span>
    </span>
  );
}
