/**
 * Type definitions for the chunking pipeline.
 * Aligns with the `chunks` and `source_files` database table columns.
 */

/**
 * A raw section produced by the markdown parser before chunking.
 * Re-exported from markdown-parser for convenience.
 */
export interface RawSection {
  heading: string;
  level: number;
  content: string;
  startLine: number;
}

/**
 * Metadata tracking a chunk's position, size, and overlap context.
 */
export interface ChunkMetadata {
  heading: string;           // Markdown heading this chunk falls under
  module: string;            // Module/section identifier
  chunkIndex: number;        // 0-based position within the source file
  tokenCount: number;        // Approximate token count (including overlap)
  hasOverlapBefore: boolean; // True if content from the previous chunk is prepended
  hasOverlapAfter: boolean;  // True if content from the next chunk is appended
}

/**
 * A processed chunk ready for contextualization and embedding.
 * Field names align directly with the `chunks` database table columns.
 */
export interface Chunk {
  content: string;        // Raw chunk text with overlap (chunks.content)
  heading: string;        // Section heading (chunks.heading)
  module: string;         // Module/section identifier (chunks.module)
  chunkIndex: number;     // 0-based position in the file (chunks.chunk_index)
  tokenCount: number;     // Approximate token count (chunks.token_count)
  metadata: ChunkMetadata;
}
