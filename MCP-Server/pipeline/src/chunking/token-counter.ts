/**
 * Token count estimation utility.
 * Uses a simple character-based heuristic (~4 characters per token).
 * Sufficient for chunking split decisions — not intended as an exact count.
 */

/**
 * Estimates the number of tokens in a text string.
 * Uses the ~4 chars/token approximation which holds well for English prose.
 *
 * @param text - The text to estimate tokens for
 * @returns Estimated token count (always >= 1 for non-empty strings)
 */
export function estimateTokens(text: string): number {
  if (text.length === 0) return 0;
  return Math.ceil(text.length / 4);
}
