# course-knowledge-mcp

**Turn any course into a Claude AI tutor.** Drop in your course markdown files, click one button, and your students (or you) can ask questions in plain English — Claude answers directly from your content.

No fine-tuning. No hallucinations from general knowledge. Just your course, made conversational.

---

## How It Works

```
Your course .md files
        │
        ▼
  Ingest Pipeline ──► chunk at headings ──► contextualize (Claude Haiku)
        │                                   ──► embed (Voyage AI)
        │                                   ──► store (Supabase pgvector)
        ▼
  MCP Server ◄── Claude.ai calls search_course on every question
        │
        └──► Hybrid search (semantic + keyword, RRF reranked) → answer
```

1. **Add content** — drop your `.md` course files into `course-files/`
2. **Ingest** — click "Run Ingest" in the browser dashboard (one click)
3. **Connect** — register the MCP server in Claude Desktop or Claude.ai
4. **Ask** — open your Claude Project, ask anything about the course

---

## Features

- **Hybrid search (RRF)** — combines pgvector cosine similarity + PostgreSQL full-text search for higher recall than either alone
- **Contextual RAG** — every chunk is enriched with a Claude Haiku summary at index time, dramatically improving retrieval relevance
- **Browser dashboard** — view ingested files, browse chunks, delete content, and trigger ingest with one click — no CLI needed
- **One-click launcher** — double-click `start.bat` to start the dashboard server and open the browser automatically
- **Heading-based chunking** — splits at `##` / `###` boundaries with overlap, targeting 400–800 tokens per chunk
- **Cascade deletes** — remove a source file and all its embeddings are atomically deleted
- **Near-zero retrieval cost** — heavy processing (contextualization + embedding) happens once at index time; retrieval costs fractions of a cent

---

## Prerequisites

| Requirement | Notes |
|-------------|-------|
| Node.js 18+ | [nodejs.org](https://nodejs.org) |
| Supabase account | Free tier works — [supabase.com](https://supabase.com) |
| Voyage AI API key | Free tier (200M tokens/month) — [voyageai.com](https://voyageai.com) |
| Anthropic API key | Pay-per-use, Haiku tier is very cheap — [console.anthropic.com](https://console.anthropic.com) |
| Claude Desktop or Claude.ai Pro/Team | For the MCP integration |

---

## Quick Start

**→ See [docs/setup-guide.md](docs/setup-guide.md) for the complete step-by-step walkthrough.**

The short version:

1. Apply both SQL migrations in `supabase/migrations/` via your Supabase SQL Editor
2. Copy `.env.example` → `.env` and fill in your 4 API keys
3. Build the TypeScript projects:
   ```bash
   cd mcp-server && npm install && npm run build
   cd ../pipeline  && npm install && npm run build
   ```
4. Double-click `start.bat` to launch the dashboard (installs root dependencies on first run)
5. Register `mcp-server/dist/server.js` as an MCP server in Claude Desktop
6. Create a Claude Project and paste `docs/system-instructions.md` into its Instructions field
7. Drop `.md` files into `course-files/` and click **Run Ingest** in the dashboard

---

## Project Structure

```
course-knowledge-mcp/
├── course-files/               # Drop your .md course files here
├── docs/
│   ├── setup-guide.md          # Full setup walkthrough
│   └── system-instructions.md  # Paste into your Claude Project Instructions
├── frontend/                   # Browser dashboard (served by start.bat)
├── mcp-server/                 # MCP server — register in Claude Desktop / Claude.ai
│   └── src/                    # TypeScript source (build with npm run build)
├── pipeline/                   # Ingestion pipeline
│   └── src/                    # TypeScript source (build with npm run build)
├── supabase/
│   └── migrations/             # Run these once in Supabase SQL Editor
├── server.js                   # Local dev server (launched by start.bat)
├── start.bat                   # Windows launcher — double-click to start
└── .env.example                # Environment variable template
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Database | [Supabase](https://supabase.com) — PostgreSQL + pgvector |
| Embedding | [Voyage AI](https://voyageai.com) — voyage-3.5, 1024 dimensions |
| Contextualization | [Anthropic](https://anthropic.com) — Claude Haiku with prompt caching |
| MCP Server | Node.js + TypeScript + [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk) |
| Pipeline | Node.js + TypeScript + [commander](https://github.com/tj/commander.js) |
| Frontend | Vanilla HTML/CSS/JS + [Supabase JS](https://github.com/supabase/supabase-js) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Claude.ai / Claude Desktop                                      │
│  Project: "Course Assistant"                                     │
│  Instructions: call search_course on every message              │
│         │                                                        │
│         │  MCP (stdio)                                           │
│         ▼                                                        │
│  ┌─────────────────────────────┐                                 │
│  │  MCP Server (Node.js)       │                                 │
│  │  tools: search_course       │                                 │
│  │         list_files          │                                 │
│  │                             │                                 │
│  │  1. Embed query (Voyage AI) │                                 │
│  │  2. Call hybrid_search RPC  │                                 │
│  │  3. Return formatted chunks │                                 │
│  └──────────────┬──────────────┘                                 │
│                 │                                                │
│                 ▼                                                │
│  ┌──────────────────────────────────────────────────────┐       │
│  │  Supabase (PostgreSQL + pgvector)                    │       │
│  │                                                      │       │
│  │  source_files: filename, module, chunk_count         │       │
│  │  chunks: content, contextual_content, embedding,     │       │
│  │          fts (tsvector), heading, token_count        │       │
│  │                                                      │       │
│  │  hybrid_search RPC: RRF(pgvector + tsvector)         │       │
│  │  delete_file_cascade RPC: atomic file deletion       │       │
│  └──────────────────────────────────────────────────────┘       │
│                 ▲                                                │
│                 │                                                │
│  ┌──────────────┴──────────────┐                                 │
│  │  Pipeline CLI (Node.js)     │                                 │
│  │                             │                                 │
│  │  ingest: .md → chunk →      │                                 │
│  │    contextualize (Haiku) →  │                                 │
│  │    embed (Voyage) → store   │                                 │
│  │                             │                                 │
│  │  delete: cascade by file    │                                 │
│  └─────────────────────────────┘                                 │
│                 ▲                                                │
│  course-files/*.md                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Cost Notes

**One-time ingestion (~1M token corpus):**
- Voyage AI embeddings: free tier (200M tokens/month)
- Claude Haiku contextualization: ~$1–3 with prompt caching

**Ongoing retrieval (per user message):**
- 1 Voyage AI embedding call: < $0.001
- Supabase query: free tier

---

## Documentation

- **[Setup Guide](docs/setup-guide.md)** — full installation, configuration, and usage walkthrough
- **[System Instructions](docs/system-instructions.md)** — copy this into your Claude Project's Instructions field

---

## License

MIT
