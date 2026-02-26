# Course RAG Prep System
## Transform raw course content into RAG-ready markdown — two commands, zero manual work

---

## What This Does

You drop a raw course folder into this tool, run two slash commands, and get a set of clean, structured markdown files ready to drop directly into your RAG pipeline.

**Input:** Raw course content — `.txt`, `.md`, `.text` files organized in module folders
**Output:** Polished `.md` files with clean `H1`/`##`/`###` hierarchy, descriptive file names, one file per topic — ready for RAG chunking at heading boundaries

**Two commands total:**
- `/start` — scans your course folder, asks a few quick questions, gets ready to process
- `/orchestrate` — processes one module per session, saves progress, picks up right where it left off

---

## Prerequisites

Before installing, confirm you have:

1. **Claude Code CLI** — installed and working. Test by opening a terminal and running `claude --version`.
2. **Windows 11** — this system is designed for Windows 11 with Git Bash.
3. **Git Bash** — needed for the bash commands the system runs internally. Installed with [Git for Windows](https://git-scm.com/download/win).
4. **Your existing RAG pipeline** — the output is designed to drop directly into `claude-mcp-rag/course-files/`.

---

## Installation

### Step 1: Find Your Claude Commands Folder

Open Git Bash and run:
```bash
ls ~/.claude/commands/
```

If you see "No such file or directory", create it:
```bash
mkdir -p ~/.claude/commands/
```

On Windows 11, `~` maps to `C:\Users\{YourUsername}`. So the full path is:
```
C:\Users\{YourUsername}\.claude\commands\
```

### Step 2: Copy the Slash Command Files

Copy the two command files from this system into your Claude commands folder.

In Git Bash (replace `{YourWorkspaceFolder}` with the actual path to this project):
```bash
cp "{YourWorkspaceFolder}/course-rag-system/slash-commands/start.md" ~/.claude/commands/start.md
cp "{YourWorkspaceFolder}/course-rag-system/slash-commands/orchestrate.md" ~/.claude/commands/orchestrate.md
```

Or copy manually in Windows Explorer:
- Navigate to `course-rag-system\slash-commands\`
- Copy `start.md` and `orchestrate.md`
- Paste them into `C:\Users\{YourUsername}\.claude\commands\`

### Step 3: Verify Installation

Open a new Claude Code chat session. Type `/` in the chat box. You should see `/start` and `/orchestrate` listed as available commands.

---

## How to Process a Course

### Step 1: Drop Your Course into the Input Folder

Find the `PLACE-RAW-COURSE-HERE` folder in this project workspace. Drop your raw course folder inside it.

**Your folder should look like this:**
```
PLACE-RAW-COURSE-HERE/
└── my-course-name/
    ├── module-01/
    │   ├── lesson-transcript.txt
    │   └── slides-notes.md
    ├── module-02/
    │   └── lecture-recording-notes.txt
    └── module-03/
        ├── workshop-notes.md
        └── q-and-a-transcript.txt
```

**Important:**
- Only `.md`, `.txt`, and `.text` files are processed. PDFs, DOCX files, and other formats must be pre-converted to text before dropping in.
- Empty folders are fine — they get skipped automatically with a note.
- Your course folder name becomes the output folder name, so use a clean name.

### Step 2: Open Claude Code and Run /start

Open a **new Claude Code chat session** in this workspace. Type:
```
/start
```

The system will:
1. Scan your `PLACE-RAW-COURSE-HERE` folder
2. Find your course, list all modules and files
3. Create a mirror output folder at `course-output/{course-name}/`
4. Ask you 2–4 quick questions about your preferences

**When the questions appear:** Answer them directly in the chat. Do NOT open a new chat — the chat will display a **DO NOT CLEAR CHAT** notice. Reply in the same chat.

**Example questions you'll see:**
- "How should output files be named — starting with the module number, module name, or both?"
- "Are there any modules you'd like to skip?"
- "There are some PDF files — have you pre-converted these to text?"

After you answer, the system finishes setup and shows:

```
+===========================================================+
|                  SAFE TO CLEAR CHAT                       |
|  Progress saved. Open a fresh chat when ready.            |
|  Send: /orchestrate                                       |
+===========================================================+
```

**You can now close or clear this chat.**

### Step 3: Open a Fresh Chat and Run /orchestrate

Open a **new Claude Code chat session**. Type:
```
/orchestrate
```

The system will:
1. Pick up the first unprocessed module automatically
2. Read each file and classify its content type (transcript, structured notes, flowing notes, or mixed)
3. Transform the content — strip timestamps and speaker labels from transcripts, fix heading hierarchy in notes, restructure flowing prose
4. Create clean `.md` output files in `course-output/{course-name}/{module-folder}/`
5. Show you a summary of what was processed

After one module is done, you'll see:
```
+===========================================================+
|                  SAFE TO CLEAR CHAT                       |
|  Progress saved. Open a fresh chat when ready.            |
|  Send: /orchestrate                                       |
|  Progress: X/Y modules complete                           |
+===========================================================+
```

**Close this chat and open a new one.**

### Step 4: Repeat Until All Modules Are Done

Each `/orchestrate` session processes one module. Repeat:
1. Open fresh chat
2. Type `/orchestrate`
3. Wait for SAFE TO CLEAR CHAT
4. Close chat and repeat

When all modules are done, you'll see the completion banner:
```
All modules complete! Drag course-output/{course-name}/ into claude-mcp-rag/course-files/.
```

### Step 5: Move Output to Your RAG Pipeline

Find the `course-output/{course-name}/` folder in this workspace. Drag the entire `{course-name}/` folder into your `claude-mcp-rag/course-files/` directory. Done.

---

## What the Output Looks Like

Each output file:
- Has exactly one `# H1` heading (the topic title, derived from the content — not the file name)
- Is organized with `##` sections for major topics and `###` sub-sections
- Has no content between the H1 and the first `##`
- Has no timestamps, speaker labels, or filler words (if it was a transcript)
- Has a descriptive file name like `module-02-email-funnel-strategy.md` (never `notes.md` or `file1.md`)

**Example output structure:**
```
course-output/
└── my-course-name/
    ├── module-01/
    │   ├── module-01-core-marketing-principles.md
    │   └── module-01-audience-segmentation-framework.md
    ├── module-02/
    │   └── module-02-email-funnel-strategy.md
    ├── module-03/
    │   ├── module-03-workshop-exercises.md
    │   └── module-03-q-and-a-session-highlights.md
    └── processing-log.md
```

If any sections are very long (estimated over 800 tokens), the file will have a comment at the top:
```
<!-- processing-notes: Sections estimated >800 tokens: Introduction to Funnels, Email Sequences -->
```
This is informational only — the file is still complete and ready to use. You can manually split those sections if your RAG pipeline needs it.

---

## Troubleshooting

### "DO NOT CLEAR CHAT appeared — what do I do?"

The system is waiting for your answer. Read the question in the chat and reply in the **same chat window**. Do not open a new chat. Do not run `/orchestrate` again in this chat.

This happens in two situations:
1. **After /start questions** — answer the 2–4 questions about your course preferences
2. **During a large file** — the system paused mid-file because it exceeded the session size limit. Just type `/orchestrate` in this same chat to continue (the banner will tell you this explicitly)

### "I ran /start again by accident — will it overwrite my output?"

No. If the system detects existing output files in `course-output/{course-name}/`, it will ask you to confirm before overwriting anything. You can safely say "no" and it will leave your existing files alone.

### "How do I reprocess a specific module?"

After all modules are complete, the final screen lists all completed modules with a reprocess offer. Send `/orchestrate` in a fresh chat and follow the prompt — you'll be able to pick a module to redo.

### "The chat ended unexpectedly — did I lose my progress?"

No. Progress is saved to `processing-state.json` after every complete module. Open a fresh chat and send `/orchestrate` — the system will automatically pick up from the last saved state.

If a session ended mid-module (before the SAFE TO CLEAR CHAT banner appeared), the system will resume that module from the beginning of its transformation step.

### "I have multiple course folders in PLACE-RAW-COURSE-HERE/"

The system will detect this during `/start` and ask you to choose which course to process. You can only process one course at a time.

### "A module has only PDF files"

PDF files are automatically skipped with a note — the system won't error. To process those files, pre-convert them to `.txt` or `.md` using any PDF-to-text tool, place the converted files in the same module folder, and re-run `/start` followed by `/orchestrate` for that module.

### "The system seems confused or stuck"

Open a fresh chat and send `/orchestrate` — the system always reads its state fresh from disk and will re-orient itself. If the issue persists, check `processing-state.json` in the workspace for any obvious corruption (it's a readable JSON file).

---

## Quick Reference

| What you want to do | Command |
|---------------------|---------|
| Set up a new course | `/start` |
| Process next module | `/orchestrate` (in a fresh chat) |
| Resume after interruption | `/orchestrate` (in a fresh chat) |
| Clear all state and start over | `/orchestrate reset` |

| Banner you see | What it means |
|----------------|---------------|
| **DO NOT CLEAR CHAT** | Answer the question displayed above. Stay in this chat. |
| **SAFE TO CLEAR CHAT** | Progress is saved. You can close this chat and open a new one. |

---

## File Reference

```
course-rag-system/
├── README.md                          ← This file
├── CEO-ORCHESTRATOR.md                ← Master controller
├── VISION-ANCHOR-VERIFICATION.md      ← Quality verification doc
├── FR-COVERAGE-MAP.md                 ← Requirements traceability
├── directors/
│   ├── SCAN-DIRECTOR.md               ← /start phase manager
│   └── PROCESS-DIRECTOR.md            ← /orchestrate phase manager
├── workers/
│   ├── folder-scanner.md              ← Scans PLACE-RAW-COURSE-HERE/
│   ├── structure-analyzer.md          ← Analyzes modules, creates output dirs
│   ├── question-generator.md          ← Generates clarifying questions
│   ├── state-initializer.md           ← Finalizes scan state
│   ├── module-selector.md             ← Picks next module to process
│   ├── content-classifier-planner.md  ← Classifies each file by type
│   ├── transcript-cleaner.md          ← Processes transcript-type files
│   ├── content-reformatter.md         ← Processes structured/notes files
│   └── session-finalizer.md           ← Optimizes, names, writes, logs
├── handlers/
│   ├── STATE-VALIDATOR.md             ← Validates state on startup
│   └── USER-INPUT-HANDLER.md          ← Processes user answers
├── schemas/
│   └── processing-state-schema.json   ← State file reference schema
└── slash-commands/
    ├── start.md                        ← Install to ~/.claude/commands/
    ├── orchestrate.md                  ← Install to ~/.claude/commands/
    └── INSTALLATION-README.md          ← Detailed install instructions
```
