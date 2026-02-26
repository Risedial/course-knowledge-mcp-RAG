# Setup Guide — Claude MCP Hybrid RAG Connector

Complete installation and configuration instructions. Follow each section in order.

---

## Prerequisites

- **Node.js** v18 or later — [nodejs.org](https://nodejs.org)
- **npm** v9 or later (included with Node.js)
- **A Supabase account** (free tier is sufficient) — [supabase.com](https://supabase.com)
- **A Voyage AI account** (free tier: 200M tokens/month) — [voyageai.com](https://www.voyageai.com)
- **An Anthropic API key** (for pipeline contextualization) — [console.anthropic.com](https://console.anthropic.com)
- **Claude.ai Pro or Team subscription** (required for MCP connector and Projects)

---

## Step 1: Create a Supabase Project

1. Go to [app.supabase.com](https://app.supabase.com) and sign in.
2. Click **New project**. Give it a name (e.g., `course-rag`).
3. Choose a region close to you.
4. Set a strong database password and save it somewhere safe.
5. Wait for the project to finish provisioning (~1 minute).

### Get your API keys

In your Supabase project dashboard:
- Go to **Settings → API**
- Copy and save:
  - **Project URL** — looks like `https://abcdefgh.supabase.co`
  - **anon (public) key** — safe to use in the browser
  - **service_role (secret) key** — keep this private; used by the pipeline only

---

## Step 2: Run Database Migrations

In your Supabase project dashboard:
1. Go to **SQL Editor** (left sidebar).
2. Click **New query**.
3. Open `supabase/migrations/001_initial_schema.sql` from this project.
4. Paste the entire contents into the SQL editor.
5. Click **Run** (or Ctrl+Enter).
6. Verify success: you should see "Success. No rows returned."

Repeat for `supabase/migrations/002_rls_policies.sql`.

### Verify the schema

After running both migrations:
- Go to **Table Editor** — you should see `source_files` and `chunks` tables.
- Go to **Database → Functions** — you should see `hybrid_search` and `delete_file_cascade`.
- Go to **Database → Indexes** — you should see the HNSW and GIN indexes on `chunks`.

---

## Step 3: Get Your API Keys

### Voyage AI

1. Go to [dash.voyageai.com](https://dash.voyageai.com) and sign up.
2. Go to **API Keys** and create a new key.
3. Copy the key — it starts with `pa-`.

### Anthropic

1. Go to [console.anthropic.com](https://console.anthropic.com) and sign in.
2. Go to **API Keys** and create a new key.
3. Copy the key — it starts with `sk-ant-`.

> **Cost note:** The pipeline uses Claude Haiku with prompt caching to generate contextual summaries. For a ~1M token corpus (~2,000 chunks), the one-time ingestion cost is roughly $1–3. Ongoing retrieval costs nothing beyond the Voyage AI embedding call per query.

---

## Step 4: Configure Environment Variables

### MCP Server

Copy `.env.example` to `.env` in `mcp-server/`:

```bash
cp .env.example mcp-server/.env
```

Edit `mcp-server/.env`:

```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
VOYAGE_API_KEY=pa-your-voyage-key
```

> The MCP server uses only the **anon key** — it only reads data, never writes.

### Pipeline

Copy `.env.example` to `.env` in `pipeline/`:

```bash
cp .env.example pipeline/.env
```

Edit `pipeline/.env`:

```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
VOYAGE_API_KEY=pa-your-voyage-key
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key
```

> The pipeline uses the **service_role key** — it writes chunks and embeddings to the database. Keep this file private and never commit it.

---

## Step 5: Install Dependencies and Build

### MCP Server

```bash
cd mcp-server
npm install
npm run build
```

This compiles TypeScript to `mcp-server/dist/`. Verify: `mcp-server/dist/server.js` should exist.

### Pipeline

```bash
cd pipeline
npm install
npm run build
```

This compiles TypeScript to `pipeline/dist/`.

---

## Step 6: Add Your Course Content

Place your course markdown files in the `course-files/` directory.

**File format requirements:**
- Files must be `.md` (Markdown)
- Use `##` and `###` headings to structure content — the chunker splits at heading boundaries
- Recommended: one file per module or topic
- Example filename: `module-01-introduction.md`

The `course-files/` directory already contains two test files (`test-module-01.md`, `test-module-02.md`) that you can test with before adding real content.

---

## Step 7: Run the Ingestion Pipeline

From the `pipeline/` directory:

```bash
# Run with ts-node (development, no build required)
npm run ingest -- --dir ../course-files

# Or run from built output
node dist/index.js ingest --dir ../course-files
```

The pipeline will:
1. Scan `course-files/` for `.md` files
2. Parse and chunk each file by headings
3. Sub-split long sections (> 800 tokens) at paragraph boundaries
4. Add 10–20% overlap between adjacent chunks
5. Call Claude Haiku to generate a 2–3 sentence contextual summary per chunk
6. Embed each `contextual_content` string with Voyage AI (`voyage-3.5`, 1024 dimensions)
7. Store everything in Supabase

**Expected output:**
```
Ingesting: module-01-introduction.md
  Chunks: 24
  Contextualizing... done
  Embedding... done
  Stored: 24 chunks
Ingesting: module-02-memory.md
  Chunks: 31
  ...
Ingestion complete. 2 files, 55 chunks.
```

### Delete a file

To remove a file and all its chunks from the database:

```bash
npm run delete -- module-01-introduction.md
```

To delete everything and start fresh:

```bash
npm run delete -- --all
```

You will be prompted to confirm before deletion.

---

## Step 8: Register the MCP Server in Claude.ai

1. Go to [claude.ai](https://claude.ai) and sign in.
2. Open **Settings** (top right).
3. Go to **Integrations** (or **MCP Servers** depending on your UI version).
4. Click **Add Integration** or **Add MCP Server**.
5. Choose **Local MCP server** (stdio transport).
6. Set the command to:

```
node /absolute/path/to/claude-mcp-rag/mcp-server/dist/server.js
```

Replace `/absolute/path/to/` with the actual absolute path to the project on your machine.

**On Windows**, use forward slashes or double backslashes:
```
node C:/Users/YourName/projects/claude-mcp-rag/mcp-server/dist/server.js
```

6. Set the working directory to `mcp-server/` (so the `.env` file is found).
7. Save. Claude.ai will test the connection — you should see the server listed as connected.

> **Troubleshooting:** If the connection fails, run the server manually to see any error output:
> ```bash
> cd mcp-server && node dist/server.js
> ```
> Common issues: missing `.env`, wrong path, or `npm run build` not completed.

---

## Step 9: Create a Claude Project with System Instructions

1. In Claude.ai, go to **Projects** and create a new project (e.g., `Course Assistant`).
2. Open **Project Settings** and find the **Instructions** field.
3. Open `docs/system-instructions.md` and copy everything below the `---` divider line.
4. Paste into the Instructions field.
5. Make sure the MCP server you registered in Step 8 is **connected to this project**.

> The system instructions tell Claude to:
> - Call `search_course` at the start of every message
> - Synthesize results naturally without mentioning the tool
> - Always retrieve fresh context even for follow-up questions

---

## Step 10: Verify the System

Start a conversation in your Claude Project and ask a question about your course content. For example:

- *"What are the key concepts from module 1?"*
- *"Explain [topic from your course]"*
- *"How does [concept A] relate to [concept B]?"*

Claude should answer naturally and accurately without any mention of searching or retrieving data.

**Signs everything is working:**
- Answers are specific to your course content
- No phrases like "based on the search results" or "I found"
- Follow-up questions get fresh, relevant context
- Questions about topics not in the corpus get answered from Claude's general knowledge

---

## Step 11: (Optional) Open the Management Dashboard

The frontend dashboard lets you view ingested files, browse chunks, and delete files without using the CLI.

1. Open `frontend/config.js` and replace the placeholder values:

```javascript
const CONFIG = {
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseAnonKey: 'your-anon-key',
};
```

2. Open `frontend/index.html` directly in a browser (double-click, or use a local server).

The dashboard shows:
- A table of all ingested files with chunk counts and sizes
- A chunk browser (click any filename to see its chunks)
- Delete buttons per file (uses `delete_file_cascade` RPC)
- Instructions for adding new content via the pipeline CLI

> The frontend uses only the anon key and makes no write calls except `delete_file_cascade`.

---

## Troubleshooting

### Pipeline: "Cannot find .env"
Make sure `.env` exists in `pipeline/` (not the project root). Check that `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `VOYAGE_API_KEY`, and `ANTHROPIC_API_KEY` are all set.

### Pipeline: Voyage AI rate limit errors
The free tier allows 2 requests/second. The pipeline handles this automatically with retry logic. If you see persistent rate limit errors, wait a minute and retry.

### Pipeline: Claude Haiku errors
Verify `ANTHROPIC_API_KEY` is valid and has sufficient credits. The pipeline falls back to using raw chunk content if contextualization fails for a chunk.

### MCP Server: Connection refused in Claude.ai
- Confirm the path in Claude.ai points to the compiled `dist/server.js`, not the TypeScript source
- Confirm `npm run build` completed in `mcp-server/`
- Run the server manually and check for startup errors

### MCP Server: "Missing required environment variables"
The server reads `.env` from the working directory at startup. Make sure Claude.ai is configured to run the server with `mcp-server/` as the working directory.

### Database: "relation chunks does not exist"
The migrations haven't been applied. Follow Step 2 again. Run `001_initial_schema.sql` first, then `002_rls_policies.sql`.

### Database: pgvector extension error
If you see `extension "vector" does not exist`, check that your Supabase project has pgvector enabled. Go to **Database → Extensions** and enable `vector`. Then re-run `001_initial_schema.sql`.

---

## Architecture Reference

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Database | Supabase (PostgreSQL + pgvector) | Stores files, chunks, embeddings |
| Embedding | Voyage AI voyage-3.5 (1024 dim) | Semantic search vectors |
| Contextualization | Claude Haiku + prompt caching | Enriches chunks with summaries |
| Search | Hybrid RRF (pgvector + tsvector) | Combines semantic + keyword search |
| MCP Server | Node.js + @modelcontextprotocol/sdk | Exposes tools to Claude.ai |
| Pipeline | Node.js + TypeScript CLI | One-time ingestion of course files |
| Frontend | Vanilla HTML/CSS/JS | File management dashboard |

---

## File Structure

```
claude-mcp-rag/
├── .env.example              # Template for environment variables
├── .gitignore
├── README.md
├── course-files/             # Place your .md course files here
│   ├── test-module-01.md
│   └── test-module-02.md
├── docs/
│   ├── setup-guide.md        # This file
│   └── system-instructions.md  # Paste into Claude Project Instructions
├── frontend/
│   ├── config.js             # Add your Supabase URL + anon key here
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── mcp-server/
│   ├── .env                  # Your MCP server env vars (not committed)
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── server.ts
│   │   ├── config.ts
│   │   ├── services/
│   │   │   ├── embedding.ts  # Embedder interface
│   │   │   ├── voyage.ts     # Voyage AI implementation
│   │   │   └── supabase.ts   # Supabase client + query helpers
│   │   └── tools/
│   │       ├── search-course.ts  # search_course MCP tool
│   │       └── list-files.ts    # list_files MCP tool
│   └── dist/                 # Compiled output (run npm run build)
├── pipeline/
│   ├── .env                  # Your pipeline env vars (not committed)
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # CLI entry point
│       ├── config.ts
│       ├── chunking/
│       │   ├── markdown-parser.ts
│       │   ├── chunker.ts
│       │   ├── token-counter.ts
│       │   └── types.ts
│       ├── embedding/
│       │   ├── embedder.ts
│       │   └── voyage.ts
│       ├── enrichment/
│       │   ├── contextualizer.ts
│       │   └── prompt.ts
│       ├── storage/
│       │   └── supabase.ts
│       └── commands/
│           ├── ingest.ts
│           └── delete.ts
└── supabase/
    └── migrations/
        ├── 001_initial_schema.sql  # Tables, indexes, RPCs
        └── 002_rls_policies.sql    # RLS policies
```
