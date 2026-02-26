/**
 * Claude Haiku contextualizer.
 *
 * For each chunk, calls Claude Haiku with the full document text (cached)
 * and the chunk text to generate a 2-3 sentence contextual summary.
 * The summary is prepended to the chunk to create contextual_content,
 * which is what gets embedded and searched.
 *
 * Prompt caching reduces cost: after the first chunk of a file, the
 * document text is served from cache for all subsequent chunks.
 */

import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config';
import { Chunk } from '../chunking/types';
import { buildContextMessages, SYSTEM_PROMPT } from './prompt';

export interface ContextualizedChunk {
  content: string;             // Raw chunk text with overlap (stored as chunks.content)
  contextual_content: string;  // Summary prepended to content (what gets embedded)
  context_summary: string | null; // The summary alone (stored separately)
  heading: string;
  module: string;
  chunkIndex: number;
  tokenCount: number;
}

export class Contextualizer {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: config.anthropicApiKey });
  }

  /**
   * Contextualizes all chunks for a single document.
   * Processes sequentially so prompt caching is effective (same document
   * text is reused across all chunks, cached after the first call).
   */
  async contextualizeChunks(
    chunks: Chunk[],
    documentText: string
  ): Promise<ContextualizedChunk[]> {
    const results: ContextualizedChunk[] = [];

    for (let i = 0; i < chunks.length; i++) {
      process.stdout.write(`    contextualizing chunk ${i + 1}/${chunks.length}...\r`);
      const result = await this.contextualizeChunk(chunks[i], documentText);
      results.push(result);
    }

    // Clear the inline progress line
    process.stdout.write(' '.repeat(50) + '\r');
    return results;
  }

  private async contextualizeChunk(
    chunk: Chunk,
    documentText: string
  ): Promise<ContextualizedChunk> {
    const messages = buildContextMessages(documentText, chunk.content);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        // Access the beta prompt caching endpoint.
        // The SDK exposes this at client.beta.promptCaching.messages.create().
        // We cast to any here to avoid coupling to beta type definitions.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const betaClient = this.client as any;
        const response = await betaClient.beta.promptCaching.messages.create({
          model: config.contextModel,
          max_tokens: config.contextMaxTokens,
          system: SYSTEM_PROMPT,
          messages,
        });

        const firstBlock = response.content?.[0];
        const summary: string | null =
          firstBlock?.type === 'text' ? String(firstBlock.text).trim() : null;

        return {
          content: chunk.content,
          contextual_content: summary
            ? `${summary}\n\n${chunk.content}`
            : chunk.content,
          context_summary: summary,
          heading: chunk.heading,
          module: chunk.module,
          chunkIndex: chunk.chunkIndex,
          tokenCount: chunk.tokenCount,
        };
      } catch (err: unknown) {
        const error = err as { status?: number; message?: string };
        const status = error?.status;

        if (status === 429) {
          const waitMs = Math.min(
            1000 * Math.pow(2, attempt) + Math.random() * 1000,
            30000
          );
          console.error(
            `\nRate limited by Anthropic. Retrying in ${Math.round(waitMs)}ms...`
          );
          await sleep(waitMs);
          continue;
        }

        if (status === 529) {
          console.error('\nAnthropic API overloaded. Retrying in 10s...');
          await sleep(10000);
          continue;
        }

        if (attempt < 2) {
          console.error(
            `\nContextualization error (chunk ${chunk.chunkIndex}): ${error.message}. Retrying in 2s...`
          );
          await sleep(2000);
          continue;
        }

        // Last attempt failed — fall through to raw-content fallback
        console.error(
          `\nContextualization failed for chunk ${chunk.chunkIndex}: ${error.message}. Using raw content.`
        );
      }
    }

    // Fallback: store raw content without a contextual summary
    return {
      content: chunk.content,
      contextual_content: chunk.content,
      context_summary: null,
      heading: chunk.heading,
      module: chunk.module,
      chunkIndex: chunk.chunkIndex,
      tokenCount: chunk.tokenCount,
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
