/**
 * MCP Server Entry Point
 * Claude MCP Hybrid RAG Connector
 *
 * Initialization flow:
 * 1. Validate required environment variables (SUPABASE_URL, SUPABASE_ANON_KEY, VOYAGE_API_KEY)
 * 2. Create McpServer instance
 * 3. Register tools (search_course, list_files)
 * 4. Connect stdio transport
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { validateConfig } from './config';
import { register as registerSearchCourse } from './tools/search-course';
import { register as registerListFiles } from './tools/list-files';

async function main(): Promise<void> {
  // Validate env vars early — throws with a clear message if any are missing
  validateConfig();

  const server = new McpServer({
    name: 'course-rag-mcp-server',
    version: '1.0.0',
  });

  // Register MCP tools
  registerSearchCourse(server);
  registerListFiles(server);

  // Connect via stdio transport (Claude.ai MCP connector protocol)
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('course-rag-mcp-server: connected via stdio');
}

main().catch((error) => {
  console.error(
    'course-rag-mcp-server:',
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
