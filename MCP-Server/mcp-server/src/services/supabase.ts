import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  return client;
}

export interface HybridSearchResult {
  id: number;
  source_file_id: string;
  chunk_index: number;
  content: string;
  contextual_content: string;
  context_summary: string | null;
  heading: string | null;
  module: string | null;
  token_count: number;
  filename: string;
  rrf_score: number;
}

export interface SourceFileInfo {
  id: string;
  filename: string;
  module: string | null;
  chunk_count: number;
  created_at: string;
}

export async function hybridSearch(
  queryText: string,
  queryEmbedding: number[],
  matchCount: number = config.defaultMatchCount
): Promise<HybridSearchResult[]> {
  const db = getSupabaseClient();
  const { data, error } = await db.rpc('hybrid_search', {
    query_text: queryText,
    query_embedding: queryEmbedding,
    match_count: matchCount,
    full_text_weight: config.fullTextWeight,
    semantic_weight: config.semanticWeight,
    rrf_k: config.rrf_k,
  });

  if (error) throw new Error(`Hybrid search failed: ${error.message}`);
  return (data || []) as HybridSearchResult[];
}

export async function listFiles(): Promise<SourceFileInfo[]> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('source_files')
    .select('id, filename, module, chunk_count, created_at')
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to list files: ${error.message}`);
  return (data || []) as SourceFileInfo[];
}
