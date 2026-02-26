/**
 * Ingest command.
 *
 * Full pipeline for ingesting markdown files into the RAG knowledge base:
 *   read .md file → parse headings → hybrid chunk → contextualize (Haiku)
 *   → embed (Voyage AI) → upsert to Supabase
 *
 * Usage:
 *   npx ts-node src/index.ts ingest ./course-files/
 *   npx ts-node src/index.ts ingest ./course-files/ --force
 */

import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import { parseMarkdownSections } from '../chunking/markdown-parser';
import { chunkSections } from '../chunking/chunker';
import { Contextualizer } from '../enrichment/contextualizer';
import { VoyageEmbedder } from '../embedding/voyage';
import {
  upsertSourceFile,
  insertChunks,
  findFileByName,
  deleteChunksByFileId,
  ChunkRecord,
} from '../storage/supabase';

interface IngestOptions {
  force: boolean;
}

/**
 * Extracts the module name from a markdown file.
 * Uses the first H1 heading if present; falls back to the filename stem.
 */
function extractModule(markdown: string, filePath: string): string {
  const h1Match = /^#\s+(.+)$/m.exec(markdown);
  return h1Match ? h1Match[1].trim() : path.basename(filePath, path.extname(filePath));
}

/**
 * Processes a single markdown file through the full ingestion pipeline.
 * Returns the number of chunks created, or 0 with skipped=true if skipped.
 */
async function ingestFile(
  filePath: string,
  options: IngestOptions,
  contextualizer: Contextualizer,
  embedder: VoyageEmbedder
): Promise<{ chunksCreated: number; skipped: boolean }> {
  const filename = path.basename(filePath);

  // Check if already ingested — skip unless --force
  const existing = await findFileByName(filename);
  if (existing && !options.force) {
    console.log(`  [skip] Already ingested. Use --force to re-ingest.`);
    return { chunksCreated: 0, skipped: true };
  }

  // Read file
  const content = fs.readFileSync(filePath, 'utf-8');
  const fileSize = Buffer.byteLength(content, 'utf-8');
  const module = extractModule(content, filePath);

  // Parse markdown → sections
  const sections = parseMarkdownSections(content);
  if (sections.length === 0) {
    console.log(`  [warn] No content sections found. Skipping.`);
    return { chunksCreated: 0, skipped: true };
  }

  // Chunk
  const chunks = chunkSections(sections, module);
  console.log(`  parsed ${sections.length} sections → ${chunks.length} chunks`);

  // Contextualize with Claude Haiku (prompt caching active per-file)
  const contextualizedChunks = await contextualizer.contextualizeChunks(chunks, content);
  console.log(`  contextualized ${contextualizedChunks.length} chunks`);

  // Embed all contextual_content strings in batches
  const textsToEmbed = contextualizedChunks.map((c) => c.contextual_content);
  const embeddings = await embedder.embed(textsToEmbed, 'document');
  console.log(`  embedded ${embeddings.length} vectors`);

  // Upsert source_file record → get ID
  const fileId = await upsertSourceFile({
    filename,
    module,
    file_size: fileSize,
    chunk_count: chunks.length,
  });

  // If re-ingesting with --force, delete old chunks first
  if (existing && options.force) {
    await deleteChunksByFileId(fileId);
  }

  // Build and insert chunk records
  const chunkRecords: ChunkRecord[] = contextualizedChunks.map((c, i) => ({
    source_file_id: fileId,
    chunk_index: c.chunkIndex,
    content: c.content,
    contextual_content: c.contextual_content,
    context_summary: c.context_summary,
    heading: c.heading || null,
    module: c.module || null,
    token_count: c.tokenCount,
    embedding: embeddings[i],
  }));

  await insertChunks(chunkRecords);

  return { chunksCreated: chunks.length, skipped: false };
}

export function createIngestCommand(): Command {
  const cmd = new Command('ingest');

  cmd
    .description('Ingest markdown files from a directory into the RAG knowledge base')
    .argument('<directory>', 'Path to the directory containing .md files')
    .option('--force', 'Re-ingest files that are already in the database', false)
    .action(async (directory: string, options: IngestOptions) => {
      const resolvedDir = path.resolve(directory);

      if (!fs.existsSync(resolvedDir)) {
        console.error(`Error: Directory not found: ${resolvedDir}`);
        process.exit(1);
      }

      // Discover all .md files
      const mdFiles = fs
        .readdirSync(resolvedDir)
        .filter((f) => f.endsWith('.md'))
        .map((f) => path.join(resolvedDir, f));

      if (mdFiles.length === 0) {
        console.log(`No .md files found in: ${resolvedDir}`);
        return;
      }

      console.log(`\nFound ${mdFiles.length} markdown file(s) in ${resolvedDir}`);
      if (options.force) console.log('--force: existing files will be re-ingested');
      console.log('');

      const contextualizer = new Contextualizer();
      const embedder = new VoyageEmbedder();

      const startTime = Date.now();
      let processedFiles = 0;
      let skippedFiles = 0;
      let failedFiles = 0;
      let totalChunks = 0;

      for (let i = 0; i < mdFiles.length; i++) {
        const filePath = mdFiles[i];
        const filename = path.basename(filePath);
        console.log(`[${i + 1}/${mdFiles.length}] ${filename}`);

        try {
          const result = await ingestFile(filePath, options, contextualizer, embedder);

          if (result.skipped) {
            skippedFiles++;
          } else {
            processedFiles++;
            totalChunks += result.chunksCreated;
            console.log(`  ✓ done — ${result.chunksCreated} chunks stored`);
          }
        } catch (error: unknown) {
          failedFiles++;
          console.error(`  ✗ failed — ${(error as Error).message}`);
        }

        console.log('');
      }

      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

      console.log('─────────────────────────────────────────');
      console.log(`Ingestion complete  (${elapsedSec}s)`);
      console.log(`  Processed : ${processedFiles} file(s), ${totalChunks} total chunks`);
      if (skippedFiles > 0) {
        console.log(`  Skipped   : ${skippedFiles} file(s) (already ingested)`);
      }
      if (failedFiles > 0) {
        console.log(`  Failed    : ${failedFiles} file(s)`);
      }
      console.log('─────────────────────────────────────────');
    });

  return cmd;
}
