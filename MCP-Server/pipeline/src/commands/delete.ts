/**
 * delete command
 *
 * Usage:
 *   npx ts-node src/index.ts delete <filename>
 *   npx ts-node src/index.ts delete --all
 *
 * Finds the file by filename in Supabase, then calls the
 * delete_file_cascade RPC to remove the file record and all
 * its chunks in one atomic operation.
 *
 * --all flag prompts for confirmation before deleting every file.
 */
import { Command } from 'commander';
import * as readline from 'readline';
import { findFileByName, listFiles, deleteFile } from '../storage/supabase';

function confirm(question: string): Promise<boolean> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'y');
    });
  });
}

export function createDeleteCommand(): Command {
  const cmd = new Command('delete');

  cmd
    .description('Delete a course file and all its chunks from the knowledge base')
    .argument('[filename]', 'Name of the file to delete (e.g. module-01.md)')
    .option('--all', 'Delete ALL ingested files (requires confirmation)')
    .action(async (filename: string | undefined, opts: { all?: boolean }) => {
      if (opts.all) {
        await deleteAll();
      } else if (filename) {
        await deleteSingle(filename);
      } else {
        console.error('Error: provide a filename or --all flag.');
        console.error('  delete <filename>   — delete a single file');
        console.error('  delete --all        — delete all files');
        process.exit(1);
      }
    });

  return cmd;
}

async function deleteSingle(filename: string): Promise<void> {
  console.log(`Looking up "${filename}"…`);

  let file;
  try {
    file = await findFileByName(filename);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (!file || !file.id) {
    console.error(`File not found: "${filename}"`);
    console.error('Use "npx ts-node src/index.ts list" to see ingested files.');
    process.exit(1);
  }

  const chunkCount = file.chunk_count ?? 0;
  const ok = await confirm(
    `Delete "${filename}" and its ${chunkCount} chunk(s)? [y/N] `
  );

  if (!ok) {
    console.log('Cancelled.');
    return;
  }

  try {
    await deleteFile(file.id);
    console.log(`Deleted: ${filename} (${chunkCount} chunks removed)`);
  } catch (err) {
    console.error(`Delete failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

async function deleteAll(): Promise<void> {
  let files;
  try {
    files = await listFiles();
  } catch (err) {
    console.error(`Error listing files: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (files.length === 0) {
    console.log('No ingested files found.');
    return;
  }

  console.log(`Found ${files.length} file(s):`);
  files.forEach(f => console.log(`  • ${f.filename} (${f.chunk_count ?? 0} chunks)`));
  console.log('');

  const ok = await confirm(
    `Delete ALL ${files.length} file(s) and all their chunks? This cannot be undone. [y/N] `
  );

  if (!ok) {
    console.log('Cancelled.');
    return;
  }

  let deleted = 0;
  for (const f of files) {
    if (!f.id) continue;
    try {
      await deleteFile(f.id);
      console.log(`  Deleted: ${f.filename}`);
      deleted++;
    } catch (err) {
      console.error(`  Failed to delete ${f.filename}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(`\nDone. ${deleted}/${files.length} files deleted.`);
}
