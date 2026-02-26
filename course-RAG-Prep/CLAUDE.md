# Course RAG Prep System

This workspace contains the Course RAG Prep system — a Claude Code-native pipeline that transforms raw course content (`.txt`, `.md`, `.text`) into RAG-ready markdown using two slash commands.

## Primary Commands

| Command | When to use |
|---------|-------------|
| `/start` | First step for any course. Scans `PLACE-RAW-COURSE-HERE/`, asks 2–4 clarifying questions, initializes state. Run this once before any `/orchestrate`. |
| `/orchestrate` | Process the next module. Run once per session in a fresh chat. Always picks up exactly where it left off. |
| `/orchestrate reset` | Clear all processing state and start over with a new course. Output files are preserved. |

## System Architecture

```
CEO-ORCHESTRATOR.md           ← Master controller (read on every /start and /orchestrate)
├── directors/
│   ├── SCAN-DIRECTOR.md      ← Manages the /start phase (4 workers in sequence)
│   └── PROCESS-DIRECTOR.md   ← Manages the /orchestrate phase (3-pass pipeline, 5 workers)
├── workers/                  ← 9 specialized executors
│   ├── folder-scanner.md         SCAN pass 1: discover course + modules
│   ├── structure-analyzer.md     SCAN pass 2: analyze structure, create output dirs
│   ├── question-generator.md     SCAN pass 3: generate clarifying questions → PAUSE
│   ├── state-initializer.md      SCAN pass 4: finalize state → SAFE TO CLEAR CHAT
│   ├── module-selector.md        PROCESS pass 1a: select next/resume in-progress module
│   ├── content-classifier-planner.md  PROCESS pass 1b: classify files, build manifest
│   ├── transcript-cleaner.md     PROCESS pass 2: transform transcript-type files
│   ├── content-reformatter.md    PROCESS pass 2: transform structured/notes files
│   └── session-finalizer.md      PROCESS pass 3: optimize headings, name files, write, log, banner
└── handlers/                 ← 2 support handlers
    ├── STATE-VALIDATOR.md        Validates processing-state.json on every session start
    └── USER-INPUT-HANDLER.md     Parses and stores user answers to questions
```

## Key Files

| File | Purpose |
|------|---------|
| `processing-state.json` | System memory — tracks course, modules, current module, progress. Created by `/start`, updated after every module. |
| `context-summary.md` | Quick orientation — last action, current module, where we left off. |
| `CEO-ORCHESTRATOR.md` | Full protocol for the master controller — read this on every invocation. |
| `schemas/processing-state-schema.json` | Annotated reference schema for all state fields and which worker reads/writes each. |
| `PLACE-RAW-COURSE-HERE/` | Drop your raw course folder here before running `/start`. |
| `course-output/` | Created automatically by `/start`. Output files written here by session-finalizer. |

## Core Principle: Stateless Execution, Stateful Workspace

Every chat session starts with ZERO conversation history. All context comes from reading workspace files. `processing-state.json` is the entire system memory. It must be read first on every session start and written after every action that changes state.

## Behavioral Rules

1. When `/start` is invoked, read `CEO-ORCHESTRATOR.md` and execute its **SCAN PROTOCOL**
2. When `/orchestrate` is invoked, read `CEO-ORCHESTRATOR.md` and follow its **command routing logic exactly**
3. Always read `processing-state.json` as the **first action** — it determines everything that follows
4. Follow director and worker instruction files precisely as written — do not improvise or skip steps
5. Never skip state file updates — they are the memory bridge between fresh chat sessions
6. **SAFE TO CLEAR CHAT must NEVER appear before `processing-state.json` is written to disk**
7. **DO NOT CLEAR CHAT must appear whenever `user_input.pending == true` or a large file session must continue**
8. When delegating to a director, read that director's `.md` file and follow its routing logic to load the correct worker
9. After each worker completes, update `processing-state.json` and `context-summary.md` before stopping

## Workflow Summary

```
Step 1 — /start  (run once per course, in any chat)
  → folder-scanner discovers course + module folders
  → structure-analyzer creates course-output/{course-name}/{module}/ mirror
  → question-generator asks 2–4 questions → DO NOT CLEAR CHAT (reply in this chat)
  → (user answers) → state-initializer writes final state → SAFE TO CLEAR CHAT

Step 2 — /orchestrate  (open fresh chat, run once per module)
  → module-selector picks next pending module (or resumes in-progress)
  → content-classifier-planner reads each file, classifies, writes manifest
  → transcript-cleaner or content-reformatter transforms each file
  → session-finalizer: optimizes headings → names files → writes .md → logs → SAFE TO CLEAR CHAT

  Repeat until completion banner appears.

Step 3 — Drag course-output/{course-name}/ into your RAG pipeline.
```

## Content Type Routing

| Classified as | Worker | Output |
|---------------|--------|--------|
| `transcript` | `transcript-cleaner.md` | 1 file — timestamps/labels stripped, topic sections created |
| `structured` | `content-reformatter.md` | 1 file — heading hierarchy corrected |
| `notes` | `content-reformatter.md` | 1 file — logical ## groupings created from prose |
| `mixed` | both workers | 2 files — transcript portion + structured portion, processed separately |

## Documentation

- `README.md` — Installation and first-use guide (start here for setup)
- `slash-commands/INSTALLATION-README.md` — Step-by-step slash command install for Windows 11
- `VISION-ANCHOR-VERIFICATION.md` — All 10 design principles verified against implementation
- `FR-COVERAGE-MAP.md` — All 28 functional requirements mapped to specific worker instructions
