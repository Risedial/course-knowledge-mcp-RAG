/**
 * Pluggable embedding interface.
 * Implementations: VoyageEmbedder (default).
 * Swap by implementing this interface with another provider.
 */
export interface Embedder {
  embed(texts: string[], inputType: 'document' | 'query'): Promise<number[][]>;
}
