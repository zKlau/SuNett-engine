export function joinWords(
  words: (string | undefined)[],
  separator = ", ",
): string {
  return words.filter(Boolean).join(separator);
}
