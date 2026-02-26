/**
 * search_course MCP Tool
 *
 * Handler flow:
 * 1. Receive query string from Claude
 * 2. Embed query via Voyage AI (input_type: "query")
 * 3. Call Supabase hybrid_search RPC with query text + embedding
 * 4. Format results as text content blocks (heading, module, contextual_content)
 * 5. Return content array
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod/v3';
import { VoyageEmbedder } from '../services/voyage';
import { hybridSearch, HybridSearchResult } from '../services/supabase';

const embedder = new VoyageEmbedder();

function formatResult(result: HybridSearchResult): string {
  const parts: string[] = [];

  const metaParts: string[] = [];
  if (result.module) metaParts.push(`Module: ${result.module}`);
  if (result.heading) metaParts.push(`Section: ${result.heading}`);
  if (metaParts.length > 0) {
    parts.push(`[${metaParts.join(' | ')}]`);
    parts.push('');
  }

  parts.push(result.contextual_content);

  return parts.join('\n');
}

// Schema defined separately to avoid deep TypeScript type instantiation
const searchCourseSchema = z.object({
  query: z
    .string()
    .describe(
      'The search query — a question or topic to find relevant course content for'
    ),
  match_count: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(8)
    .describe('Number of results to return (default 8, max 20)'),
});

export function register(server: McpServer): void {
  server.tool(
    'search_course',
    'Search the course knowledge base for content relevant to a query. Returns the most relevant passages from course materials.',
    searchCourseSchema.shape,
    async ({ query, match_count }) => {
      const count: number = match_count ?? 8;

      // Embed the query using Voyage AI (input_type: "query")
      const embeddings = await embedder.embed([query], 'query');
      const queryEmbedding = embeddings[0];

      // Hybrid search: RRF of pgvector cosine + tsvector keyword
      const results = await hybridSearch(query, queryEmbedding, count);

      if (results.length === 0) {
        return {
          content: [
            {
              type: 'text' as const,
              text: 'No relevant course content found for this query.',
            },
          ],
        };
      }

      const content = results.map((result: HybridSearchResult) => ({
        type: 'text' as const,
        text: formatResult(result),
      }));

      return { content };
    }
  );
}
