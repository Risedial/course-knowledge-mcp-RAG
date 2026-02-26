#!/usr/bin/env node
/**
 * Pipeline CLI Entry Point
 * Claude MCP Hybrid RAG Connector
 *
 * Commands:
 *   ingest <directory>   Ingest markdown files into the knowledge base
 *   delete <filename>    Delete a file and all its chunks
 *   delete --all         Delete all ingested files (with confirmation)
 *
 * Usage:
 *   npx ts-node src/index.ts ingest ./course-files/
 *   npx ts-node src/index.ts delete module-01.md
 *   npx ts-node src/index.ts delete --all
 *   npx ts-node src/index.ts --help
 */

import { Command } from 'commander';
import { createIngestCommand } from './commands/ingest';
import { createDeleteCommand } from './commands/delete';

const program = new Command();

program
  .name('course-rag-pipeline')
  .description('Preprocessing pipeline for the Claude MCP Hybrid RAG Connector')
  .version('1.0.0');

program.addCommand(createIngestCommand());
program.addCommand(createDeleteCommand());

program.parse(process.argv);
