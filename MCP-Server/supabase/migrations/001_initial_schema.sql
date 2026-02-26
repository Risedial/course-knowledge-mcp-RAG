-- ============================================================
-- 001_initial_schema.sql
-- Claude MCP Hybrid RAG Connector — Foundation Schema
-- ============================================================

-- Enable pgvector extension for vector storage
create extension if not exists vector with schema extensions;

-- ============================================================
-- Table: source_files
-- Tracks uploaded markdown files. Parent table for cascade deletes.
-- ============================================================
create table source_files (
  id          uuid primary key default gen_random_uuid(),
  filename    text not null unique,
  module      text,
  file_size   integer,
  chunk_count integer default 0,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create index idx_source_files_filename on source_files (filename);
create index idx_source_files_module on source_files (module);

-- ============================================================
-- Table: chunks
-- Stores chunked, contextualized, embedded course content.
-- ============================================================
create table chunks (
  id                  bigint primary key generated always as identity,
  source_file_id      uuid not null references source_files(id) on delete cascade,
  chunk_index         integer not null,
  content             text not null,
  contextual_content  text not null,
  context_summary     text,
  heading             text,
  module              text,
  token_count         integer,
  fts                 tsvector generated always as (
                        to_tsvector('english', contextual_content)
                      ) stored,
  embedding           vector(1024),
  created_at          timestamptz default now()
);

-- Foreign key index for cascade delete performance
create index idx_chunks_source_file_id on chunks (source_file_id);

-- HNSW index for fast cosine similarity search
create index idx_chunks_embedding_hnsw on chunks
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- GIN index for full-text search
create index idx_chunks_fts on chunks using gin (fts);

-- Composite index for browsing chunks by file
create index idx_chunks_file_position on chunks (source_file_id, chunk_index);

-- ============================================================
-- RPC: hybrid_search
-- Combines pgvector cosine similarity with tsvector keyword
-- search using Reciprocal Rank Fusion (RRF).
-- ============================================================
create or replace function hybrid_search(
  query_text       text,
  query_embedding  vector(1024),
  match_count      int default 10,
  full_text_weight float default 1.0,
  semantic_weight  float default 1.0,
  rrf_k            int default 50
)
returns table (
  id                  bigint,
  source_file_id      uuid,
  chunk_index         integer,
  content             text,
  contextual_content  text,
  context_summary     text,
  heading             text,
  module              text,
  token_count         integer,
  filename            text,
  rrf_score           float
)
language sql
as $$
with full_text as (
  select
    c.id,
    row_number() over (
      order by ts_rank_cd(c.fts, websearch_to_tsquery(query_text)) desc
    ) as rank_ix
  from chunks c
  where c.fts @@ websearch_to_tsquery(query_text)
  order by rank_ix
  limit least(match_count, 30) * 2
),
semantic as (
  select
    c.id,
    row_number() over (
      order by c.embedding <=> query_embedding
    ) as rank_ix
  from chunks c
  order by rank_ix
  limit least(match_count, 30) * 2
)
select
  c.id,
  c.source_file_id,
  c.chunk_index,
  c.content,
  c.contextual_content,
  c.context_summary,
  c.heading,
  c.module,
  c.token_count,
  sf.filename,
  (
    coalesce(1.0 / (rrf_k + ft.rank_ix), 0.0) * full_text_weight +
    coalesce(1.0 / (rrf_k + sem.rank_ix), 0.0) * semantic_weight
  ) as rrf_score
from
  full_text ft
  full outer join semantic sem on ft.id = sem.id
  join chunks c on coalesce(ft.id, sem.id) = c.id
  join source_files sf on c.source_file_id = sf.id
order by rrf_score desc
limit least(match_count, 30);
$$;

-- ============================================================
-- RPC: delete_file_cascade
-- Deletes a source file and all its chunks (via FK cascade).
-- ============================================================
create or replace function delete_file_cascade(file_id uuid)
returns void
language sql
as $$
  delete from source_files where id = file_id;
$$;
