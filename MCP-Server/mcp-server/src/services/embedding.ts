/**
 * Pluggable embedding interface for the MCP server.
 * Implementations: VoyageEmbedder (default).
 */
export interface Embedder {
  embed(texts: string[], inputType: 'document' | 'query'): Promise<number[][]>;
}
