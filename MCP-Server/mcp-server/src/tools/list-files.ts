/**
 * list_files MCP Tool (post-MVP)
 *
 * Returns a formatted table of all ingested source files:
 * filename, module, chunk count, and ingestion date.
 *
 * Useful for Claude to know what course material is available
 * before deciding how to answer a question.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { listFiles, SourceFileInfo } from '../services/supabase';

function formatFileTable(files: SourceFileInfo[]): string {
  if (files.length === 0) {
    return 'No course files have been ingested yet.';
  }

  const lines: string[] = [
    `${files.length} course file(s) in the knowledge base:\n`,
  ];

  for (const f of files) {
    const module = f.module ? ` [${f.module}]` : '';
    const date = f.created_at ? new Date(f.created_at).toLocaleDateString() : '';
    lines.push(`• ${f.filename}${module} — ${f.chunk_count} chunks  (added ${date})`);
  }

  return lines.join('\n');
}

export function register(server: McpServer): void {
  server.tool(
    'list_files',
    'List all course files currently in the knowledge base. Returns filenames, module labels, and chunk counts.',
    {},
    async () => {
      const files = await listFiles();
      return {
        content: [
          {
            type: 'text' as const,
            text: formatFileTable(files),
          },
        ],
      };
    }
  );
}
