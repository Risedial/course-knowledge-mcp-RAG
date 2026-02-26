import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? '',
  voyageApiKey: process.env.VOYAGE_API_KEY ?? '',

  // Search defaults
  defaultMatchCount: 8,
  rrf_k: 50,
  semanticWeight: 1.0,
  fullTextWeight: 1.0,

  // Embedding
  embeddingModel: 'voyage-3.5',
  embeddingDimensions: 1024,
};

export function validateConfig(): void {
  const missing: string[] = [];
  if (!config.supabaseUrl) missing.push('SUPABASE_URL');
  if (!config.supabaseAnonKey) missing.push('SUPABASE_ANON_KEY');
  if (!config.voyageApiKey) missing.push('VOYAGE_API_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        `Check that a .env file exists in mcp-server/ with these values set.`
    );
  }
}
