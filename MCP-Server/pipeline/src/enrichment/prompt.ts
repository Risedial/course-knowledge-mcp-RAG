/**
 * Contextualization prompt template for Claude Haiku.
 *
 * Uses prompt caching: the full document text is marked with cache_control
 * so it is cached after the first chunk of each file, reducing per-chunk
 * cost significantly for large documents.
 */

export const SYSTEM_PROMPT =
  'You are a helpful assistant that provides brief contextual summaries.';

/**
 * A content block for the Anthropic messages API.
 * cache_control is the prompt caching marker.
 */
export interface ContentBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/**
 * A user message for the Anthropic messages API.
 */
export interface ContextPromptMessage {
  role: 'user';
  content: ContentBlock[];
}

/**
 * Builds the messages array for a Claude Haiku contextualization call.
 *
 * The document text block is marked with cache_control: ephemeral so the
 * Anthropic API caches it after the first request for each file. All
 * subsequent chunks of the same file reuse the cached document, saving
 * ~85% of input tokens per chunk call.
 *
 * @param documentText - Full source markdown file text (will be cached)
 * @param chunkContent - The specific chunk text to contextualize
 */
export function buildContextMessages(
  documentText: string,
  chunkContent: string
): ContextPromptMessage[] {
  return [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: `<document>\n${documentText}\n</document>`,
          cache_control: { type: 'ephemeral' },
        },
        {
          type: 'text',
          text: `\n\nHere is a chunk from the document:\n<chunk>\n${chunkContent}\n</chunk>\n\nWrite a short (2-3 sentence) contextual summary that situates this chunk within the broader document. Focus on what topic is being discussed and how it relates to surrounding content.`,
        },
      ],
    },
  ];
}
