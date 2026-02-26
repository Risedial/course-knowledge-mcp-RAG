/**
 * Hybrid chunking engine.
 *
 * Strategy (in order):
 * 1. Heading-based primary split — each ## / ### section = one chunk
 * 2. Sub-splitting — sections exceeding MAX_CHUNK_TOKENS are split at
 *    paragraph boundaries into ~TARGET_CHUNK_TOKENS-sized sub-chunks
 * 3. Overlap — adjacent chunks share OVERLAP_PERCENTAGE of boundary content
 *    (previous chunk's tail prepended, next chunk's head appended)
 */

import { ParsedSection } from './markdown-parser';
import { Chunk, ChunkMetadata } from './types';
import { estimateTokens } from './token-counter';

// Chunking constants (aligned with blueprint Section 8b)
const MAX_CHUNK_TOKENS = 800;
const TARGET_CHUNK_TOKENS = 500;   // Target for sub-chunks; yields ~3-4 per 2000-token section
const OVERLAP_PERCENTAGE = 0.15;   // 15% overlap between adjacent chunks
const MIN_OVERLAP_TOKENS = 30;
const MAX_OVERLAP_TOKENS = 100;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Splits content at paragraph boundaries (double newlines) into groups of
 * at most targetTokens. If a single paragraph exceeds targetTokens it is
 * kept as its own sub-chunk rather than further splitting.
 */
function splitAtParagraphs(content: string, targetTokens: number): string[] {
  const paragraphs = content.split(/\n{2,}/);
  const subChunks: string[] = [];
  let currentParagraphs: string[] = [];
  let currentTokens = 0;

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (trimmed.length === 0) continue;

    const paraTokens = estimateTokens(trimmed);

    if (currentTokens + paraTokens > targetTokens && currentParagraphs.length > 0) {
      subChunks.push(currentParagraphs.join('\n\n'));
      currentParagraphs = [trimmed];
      currentTokens = paraTokens;
    } else {
      currentParagraphs.push(trimmed);
      currentTokens += paraTokens;
    }
  }

  if (currentParagraphs.length > 0) {
    subChunks.push(currentParagraphs.join('\n\n'));
  }

  return subChunks;
}

/**
 * Returns the last overlapTokens worth of text from content, trimmed to the
 * nearest word boundary.
 */
function getOverlapTail(text: string, overlapTokens: number): string {
  const overlapChars = overlapTokens * 4;
  if (text.length <= overlapChars) return text;

  const startIdx = text.length - overlapChars;
  // Walk forward to the next word boundary after startIdx
  const spaceIdx = text.indexOf(' ', startIdx);
  return spaceIdx === -1 ? text.slice(startIdx) : text.slice(spaceIdx + 1);
}

/**
 * Returns the first overlapTokens worth of text from content, trimmed to the
 * nearest word boundary.
 */
function getOverlapHead(text: string, overlapTokens: number): string {
  const overlapChars = overlapTokens * 4;
  if (text.length <= overlapChars) return text;

  // Walk backward from overlapChars to the nearest word boundary
  const spaceIdx = text.lastIndexOf(' ', overlapChars);
  return spaceIdx === -1 ? text.slice(0, overlapChars) : text.slice(0, spaceIdx);
}

// ---------------------------------------------------------------------------
// Core chunker
// ---------------------------------------------------------------------------

/**
 * Converts parsed markdown sections into Chunks using a three-phase hybrid strategy:
 * heading-based splitting → paragraph sub-splitting → boundary overlap.
 *
 * @param sections  - Parsed sections from parseMarkdownSections()
 * @param module    - Module/section identifier extracted from the source file
 * @returns         - Ordered array of Chunks ready for contextualization and embedding
 */
export function chunkSections(sections: ParsedSection[], module: string): Chunk[] {
  // -------------------------------------------------------------------------
  // Phase 1 + 2: Generate core chunk contents (heading split + sub-splitting)
  // -------------------------------------------------------------------------
  const coreChunks: Array<{ content: string; heading: string }> = [];

  for (const section of sections) {
    const tokenCount = estimateTokens(section.content);

    if (tokenCount <= MAX_CHUNK_TOKENS) {
      // Section fits in a single chunk — no sub-splitting needed
      coreChunks.push({ content: section.content, heading: section.heading });
    } else {
      // Sub-split at paragraph boundaries
      const subContents = splitAtParagraphs(section.content, TARGET_CHUNK_TOKENS);
      for (const subContent of subContents) {
        coreChunks.push({ content: subContent, heading: section.heading });
      }
    }
  }

  // -------------------------------------------------------------------------
  // Phase 3: Add boundary overlap to each chunk
  // -------------------------------------------------------------------------
  const chunks: Chunk[] = coreChunks.map((core, i) => {
    const coreTokens = estimateTokens(core.content);
    const overlapTokens = Math.min(
      MAX_OVERLAP_TOKENS,
      Math.max(MIN_OVERLAP_TOKENS, Math.floor(coreTokens * OVERLAP_PERCENTAGE))
    );

    const hasPrev = i > 0;
    const hasNext = i < coreChunks.length - 1;

    let finalContent = core.content;

    if (hasPrev) {
      const tail = getOverlapTail(coreChunks[i - 1].content, overlapTokens);
      if (tail.length > 0) {
        finalContent = tail + '\n\n' + finalContent;
      }
    }

    if (hasNext) {
      const head = getOverlapHead(coreChunks[i + 1].content, overlapTokens);
      if (head.length > 0) {
        finalContent = finalContent + '\n\n' + head;
      }
    }

    const tokenCount = estimateTokens(finalContent);

    const metadata: ChunkMetadata = {
      heading: core.heading,
      module,
      chunkIndex: i,
      tokenCount,
      hasOverlapBefore: hasPrev,
      hasOverlapAfter: hasNext,
    };

    return {
      content: finalContent,
      heading: core.heading,
      module,
      chunkIndex: i,
      tokenCount,
      metadata,
    };
  });

  return chunks;
}
