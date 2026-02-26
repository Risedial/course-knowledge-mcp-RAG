import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseServiceKey);
  }
  return client;
}

export interface SourceFileRecord {
  id?: string;
  filename: string;
  module: string | null;
  file_size: number;
  chunk_count: number;
}

export interface ChunkRecord {
  source_file_id: string;
  chunk_index: number;
  content: string;
  contextual_content: string;
  context_summary: string | null;
  heading: string | null;
  module: string | null;
  token_count: number;
  embedding: number[];
}

export async function upsertSourceFile(file: SourceFileRecord): Promise<string> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('source_files')
    .upsert(
      {
        filename: file.filename,
        module: file.module,
        file_size: file.file_size,
        chunk_count: file.chunk_count,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'filename' }
    )
    .select('id')
    .single();

  if (error) throw new Error(`Failed to upsert source file: ${error.message}`);
  return data.id;
}

export async function insertChunks(chunks: ChunkRecord[]): Promise<void> {
  const db = getSupabaseClient();

  // Insert in batches of 50 to avoid payload limits
  const batchSize = 50;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const { error } = await db.from('chunks').insert(batch);
    if (error) throw new Error(`Failed to insert chunks (batch ${i / batchSize + 1}): ${error.message}`);
  }
}

export async function deleteChunksByFileId(fileId: string): Promise<void> {
  const db = getSupabaseClient();
  const { error } = await db.from('chunks').delete().eq('source_file_id', fileId);
  if (error) throw new Error(`Failed to delete chunks: ${error.message}`);
}

export async function listFiles(): Promise<SourceFileRecord[]> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('source_files')
    .select('id, filename, module, file_size, chunk_count')
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to list files: ${error.message}`);
  return data || [];
}

export async function deleteFile(fileId: string): Promise<void> {
  const db = getSupabaseClient();
  const { error } = await db.rpc('delete_file_cascade', { file_id: fileId });
  if (error) throw new Error(`Failed to delete file: ${error.message}`);
}

export async function findFileByName(filename: string): Promise<SourceFileRecord | null> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('source_files')
    .select('id, filename, module, file_size, chunk_count')
    .eq('filename', filename)
    .maybeSingle();

  if (error) throw new Error(`Failed to find file: ${error.message}`);
  return data;
}
