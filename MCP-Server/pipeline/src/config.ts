import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  // Lazy getters — only throw when accessed, not at import time.
  // This allows `--help` and other informational operations to work without a .env file.
  get supabaseUrl() { return requireEnv('SUPABASE_URL'); },
  get supabaseServiceKey() { return requireEnv('SUPABASE_SERVICE_KEY'); },
  get voyageApiKey() { return requireEnv('VOYAGE_API_KEY'); },
  get anthropicApiKey() { return requireEnv('ANTHROPIC_API_KEY'); },

  // Chunking
  maxChunkTokens: 800,
  targetChunkTokens: 400,
  overlapPercentage: 0.15,

  // Embedding
  embeddingModel: 'voyage-3.5',
  embeddingDimensions: 1024,
  embeddingBatchSize: 64,

  // Contextualization
  contextModel: 'claude-haiku-4-5-20251001',
  contextMaxTokens: 150,
};
