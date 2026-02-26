# Functional Requirements Coverage Map
## Course RAG Prep Orchestration System

**Generated:** Sprint 8 (Quality + Deployment Prep)
**Source:** SSOT Section 3 — 28 Functional Requirements
**Status:** All 28 FRs MAPPED — no gaps

---

## Summary

| Phase | FR Count | Coverage |
|-------|----------|----------|
| SCAN Phase | 8 | ✅ 8/8 |
| PROCESS Phase: Core | 6 | ✅ 6/6 |
| PROCESS Phase: Transformation | 6 | ✅ 6/6 |
| PROCESS Phase: Finalization | 8 | ✅ 8/8 |
| **Total** | **28** | **✅ 28/28** |

---

## SCAN Phase Requirements

### FR-001: Folder Discovery
**Requirement:** Recursively discovers the course folder inside `PLACE-RAW-COURSE-HERE/`, enumerates all module subfolders.

**Implemented in:** `workers/folder-scanner.md`
- **Section:** "Step 1: Discover Course Folder"
- **Instruction:** Lists top-level directories with `find "PLACE-RAW-COURSE-HERE/" -maxdepth 1 -mindepth 1 -type d`. Lists module subfolders with `find "PLACE-RAW-COURSE-HERE/{course}" -maxdepth 1 -mindepth 1 -type d`.
- **Status:** ✅ Implemented

---

### FR-002: File Enumeration with Types and Sizes
**Requirement:** Lists files with types and sizes within each module folder.

**Implemented in:** `workers/folder-scanner.md`
- **Section:** "Step 3: Enumerate Files"
- **Instruction:** Runs `find "PLACE-RAW-COURSE-HERE/{course}" -type f`, filters for `.md`, `.txt`, `.text` extensions, records file sizes. Binary files with other extensions are flagged as "will be skipped".
- **Status:** ✅ Implemented

---

### FR-003: Multiple Course Detection
**Requirement:** If multiple course folders exist in the input directory, pauses and asks the user which to process before continuing.

**Implemented in:** `workers/folder-scanner.md`
- **Section:** "Step 2: Multiple Course Detection"
- **Instruction:** If `find` returns >1 directory at top level of `PLACE-RAW-COURSE-HERE/`, pauses and displays a numbered list asking user to choose. Sets `user_input.pending = true`. Does not proceed until user answers.
- **Status:** ✅ Implemented

---

### FR-004: Graceful Skip of Empty and Binary-Only Modules
**Requirement:** Empty module folders and modules containing only binary files are skipped with a logged warning rather than causing an error.

**Implemented in:** `workers/folder-scanner.md` + `workers/structure-analyzer.md`
- **folder-scanner.md Section:** "Binary File Detection" — flags non-.md/.txt/.text files as skipped, logs them.
- **structure-analyzer.md Section:** "Module Flags" — if a module has 0 processable files, sets `skip_reason` on that module object. If a module has only binary files, sets `skip_reason`.
- **state-initializer.md:** Modules with `skip_reason` are set to `status="skipped"` in the modules array. Logged in SCAN summary displayed to user.
- **Status:** ✅ Implemented

---

### FR-005: Structure Analyzer
**Requirement:** Produces module count, per-module file counts, file types, size estimates, and flags empty or binary-only folders.

**Implemented in:** `workers/structure-analyzer.md`
- **Section:** "Step 2: Analyze Each Module"
- **Instruction:** For each module: computes file count, total size estimate with `du -sh`, flags if 0 processable files, flags if only binary files. Writes to state: `scan_phase.module_count`, `scan_phase.file_count`, populates `modules` array with per-module data.
- **Status:** ✅ Implemented

---

### FR-006: Output Directory Initializer
**Requirement:** Creates `course-output/{course-name}/` with an exact mirror of the input folder hierarchy.

**Implemented in:** `workers/structure-analyzer.md`
- **Section:** "Step 3: Create Output Directories"
- **Instruction:** `mkdir -p "course-output/{course_name}/{module_name}"` for every non-skipped module. Uses exact same folder names as input. All paths quoted for Windows 11 compatibility.
- **Status:** ✅ Implemented

---

### FR-007: Clarifying Question Generator
**Requirement:** Generates 2–4 targeted questions based on what was found (content type expectations, naming preferences, modules to skip or handle specially).

**Implemented in:** `workers/question-generator.md`
- **Section:** "Step 2: Question Generation Rules"
- **Instruction:** Always asks about naming preferences and modules to skip. Conditionally asks about binary file pre-conversion (if binary files found) and mixed content handling (if mixed content detected). NEVER more than 4 questions. NEVER fewer than 2. Sets `user_input.pending = true` and displays DO NOT CLEAR CHAT banner.
- **Status:** ✅ Implemented

---

### FR-008: State Initializer
**Requirement:** Writes `processing-state.json` with all modules set to "pending", saves user's clarifying answers, and sets up `context-summary.md`.

**Implemented in:** `workers/state-initializer.md`
- **Section:** "Step 2: Incorporate Answers" + "Step 3: Finalize State"
- **Instruction:** Reads user answers from state. Applies skip preferences. Sets `scan_phase.status = "complete"`, `scan_phase.completed_at`, clears `user_input`, sets `completion.total_modules`. Writes `context-summary.md` with course name, module count, module list with statuses, and "Ready to process — send /orchestrate to begin". Displays SAFE TO CLEAR CHAT.
- **Status:** ✅ Implemented

---

### FR-009: Existing Output Handling
**Requirement:** If `course-output/{course-name}/` already contains files, confirms with the user before overwriting. Does NOT silently overwrite.

**Implemented in:** `workers/structure-analyzer.md`
- **Section:** "Step 3: Existing Output Detection"
- **Instruction:** Before creating directories, checks if `course-output/{course_name}/` exists and contains any `.md` files. If yes: displays a confirmation prompt (DO NOT CLEAR CHAT) asking user to confirm overwrite vs. keep existing. Explicitly states "Do NOT silently overwrite".
- **Status:** ✅ Implemented

---

## PROCESS Phase: Core Requirements

### FR-010: Module Selector — Next Pending
**Requirement:** Reads `processing-state.json` and selects the next pending module.

**Implemented in:** `workers/module-selector.md`
- **Section:** "Step 2: Priority Logic — Pending"
- **Instruction:** After checking for in-progress modules (none found), finds the first module with `status="pending"` → selects it. Sets module status to "in-progress" in modules array, sets `current_module.name`, `current_module.status`, initializes `transformation_progress`.
- **Status:** ✅ Implemented

---

### FR-011: Module Selector — Resume In-Progress
**Requirement:** If a module is "in-progress" (session ended mid-module), resumes that module first.

**Implemented in:** `workers/module-selector.md`
- **Section:** "Step 2: Priority Logic — In-Progress First"
- **Instruction:** FIRST checks for any module with `status="in-progress"`. If found: resumes it by populating `current_module` from existing `classification_manifest`. This check happens BEFORE looking for pending modules. Comment: "Resume in-progress modules before starting new ones — this is the core resumability guarantee."
- **Status:** ✅ Implemented

---

### FR-012: Per-File Content Classifier
**Requirement:** Classifies each file in the selected module independently as `transcript`, `structured`, `notes`, or `mixed` using content signals.

**Implemented in:** `workers/content-classifier-planner.md`
- **Section:** "Step 2: Classification Heuristics"
- **Instruction:** Reads first 50–100 lines of each file. Uses decision matrix: timestamp patterns detect transcript, heading density detects structured, flowing prose detects notes, mixed signals → mixed. Conservative fallback: any timestamp → transcript or mixed. Classifies each file independently.
- **Status:** ✅ Implemented

---

### FR-013: Module Planner
**Requirement:** Before any transformation, determines how many output files the module needs, what each will contain, and provisional titles.

**Implemented in:** `workers/content-classifier-planner.md`
- **Section:** "Step 3: Output Plan Generation"
- **Instruction:** For each file: determines output files (1 for single-type, 2 for mixed). Generates provisional descriptive titles from content meaning (not file names). Writes complete `classification_manifest` to state BEFORE any transformation begins. Manifest serves as the resumption anchor.
- **Status:** ✅ Implemented

---

### FR-014: Mixed Content Separation
**Requirement:** When a module contains both transcript files and structured/notes files, processes each type independently and writes separate output files.

**Implemented in:** `workers/content-classifier-planner.md` + `directors/PROCESS-DIRECTOR.md`
- **content-classifier-planner.md Section:** "Step 3 — Mixed Files" — creates a 2-file output plan for each mixed file (transcript portion → file 1, structured portion → file 2).
- **PROCESS-DIRECTOR.md Section:** "Step Routing — Mixed Files" — routes to `transcript-cleaner.md` first (transcript portion), then `content-reformatter.md` (structured portion). Both results passed to session-finalizer as separate content strings. GAP-001 fix: explicit extraction guidance for which content goes to which worker.
- **Status:** ✅ Implemented

---

## PROCESS Phase: Transformation Requirements

### FR-015: Transcript Cleaner
**Requirement:** Strips timestamps, speaker labels, and filler words from transcript content; reorganizes into logical topic sections under `##` and `###` headings; preserves all substantive content.

**Implemented in:** `workers/transcript-cleaner.md`
- **Section:** "Step 2: Stripping Rules" + "Step 3: Restructuring Rules"
- **Stripping:** Timestamps: `[00:00:00]`, `(0:00)`, `HH:MM:SS` at line start, mid-line timestamps. Speaker labels: `Speaker 1:`, `Host:`, `[Name]:`, `INTERVIEWER:`, `Name -` at line start. Filler words: um, uh, you know, like, right, basically — only when non-substantive ("like" as comparison is preserved).
- **Restructuring:** Groups related content under `##` headings. Creates `###` sub-sections for sub-topics. No content between H1 and first `##`. Descriptive heading text from actual content. Target: 3–6 major sections. H1 derived from main topic — not the file name.
- **Status:** ✅ Implemented

---

### FR-016: Content Reformatter
**Requirement:** Cleans heading hierarchies and imposes logical structure on structured course content and notes; ensures no content appears between the H1 and first `##` heading.

**Implemented in:** `workers/content-reformatter.md`
- **Section:** "Step 2: Heading Correction Rules" + "Step 3: Notes-Specific Rules" + "Step 4: Structured-Specific Rules"
- **Shared rules:** Fix `####` → `###`. If multiple H1s: keep first, merge others into `##`. Move content before first `##` under first `##`. Fix empty headings from following content. Exactly one H1.
- **Notes mode:** Creates `##` groupings from flowing paragraphs with no headings. Groups related bullet points. No content invention.
- **Structured mode:** Preserves existing valid structure. Cleans inconsistent heading levels. Merges duplicate headings.
- **Status:** ✅ Implemented

---

### FR-017: Heading Optimizer
**Requirement:** Validates and corrects the final heading hierarchy — exactly one H1, all major topics under `##`, subtopics under `###`, all heading text descriptively specific.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 1
- **Section:** "Sub-task 1: Heading Optimizer"
- **Instruction:** Validates: count H1 (exactly 1), count `##` (at least 1), verify no content between H1 and first `##`, check all heading text for generic terms (forbidden: Introduction, Overview, Content, Notes, Transcript, Module [N], Section [N]). Fixes violations: generates H1 from content if missing, converts extra H1s to `##`, moves pre-`##` content, regenerates generic headings. Logs each fix. Content is "heading-validated" before passing to Sub-task 2.
- **Status:** ✅ Implemented

---

### FR-018: Token Target Flagging
**Requirement:** Adds a `<!-- processing-notes -->` comment block at the top of any output file where sections are estimated to exceed the 400–800 token target. Identifies the oversized sections by heading name. Does NOT auto-split content.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 2
- **Section:** "Sub-task 2: Token Flagger"
- **Instruction:** For each `##` section: estimates character count from `##` heading to next `##` or end of content. If count >3000 chars (≈800 tokens at 4 chars/token): flags this section. If any sections flagged: adds `<!-- processing-notes: Sections estimated >800 tokens: [heading1], [heading2] -->` at the very top of the file content. Explicitly: "Never auto-split. This is informational only."
- **Status:** ✅ Implemented

---

### FR-019: File Namer
**Requirement:** Generates descriptive file names derived from the actual content of each output file. Generic names (`file1.md`, `introduction.md`, `module-a.md`) are forbidden.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 3
- **Section:** "Sub-task 3: File Namer"
- **Instruction:** Generates a descriptive slug from the actual content (main subject). Format: `{module-folder-name}-{descriptive-slug}.md`. Forbidden name patterns: file1, introduction, overview, notes, transcript, module-a, lesson-N, content, summary — REJECT and regenerate if matched. Updates `output_plan` entries with `final_file_name`.
- **Status:** ✅ Implemented

---

## PROCESS Phase: Finalization Requirements

### FR-020: Output Writer
**Requirement:** Writes final validated `.md` files to `course-output/{course-name}/{module-folder}/`.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 4
- **Section:** "Sub-task 4: Output Writer"
- **Instruction:** For each output file: checks if file already exists — if identical content: skip; if different content: log warning and overwrite; if new: write. Writes final content string to `course-output/{course_name}/{module_name}/{final_file_name}`. Idempotency rule: checking existence before every write makes re-running safe. Updates `current_module.output_files` array.
- **Status:** ✅ Implemented

---

### FR-021: State Updater
**Requirement:** Marks the module "complete" in `processing-state.json` after all output files are written.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 5
- **Section:** "Sub-task 5: State Updater"
- **Instruction:** Marks module `status="complete"` with `output_files` list and `completed_at` timestamp. Increments `completion.completed_modules`. Checks if `completed_modules >= total_modules` → sets `completion.all_complete = true`. Clears `current_module` and `large_file_progress`. Writes `processing-state.json`. Explicit ordering: state written ONLY AFTER all output files confirmed written. "THIS IS THE STATE-SAVE MOMENT."
- **Status:** ✅ Implemented

---

### FR-022: Per-Module Processing Summary
**Requirement:** Displays in chat after each module: module name, files processed, content type per file, output files created (with names), headings generated, estimated chunk count, flagged sections.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 7
- **Section:** "Sub-task 7: Summary Display"
- **Instruction:** Displays in chat: module name, files processed (file name + size + type), output files created (with names), estimated chunk count per file (total `##` + `###` count), flagged sections. Follows FR-022 specification exactly.
- **Status:** ✅ Implemented

---

### FR-023: Processing Log
**Requirement:** Writes or appends a detailed transformation entry to `course-output/{course-name}/processing-log.md` after each module — full audit trail of every processing decision.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 6
- **Section:** "Sub-task 6: Log Writer"
- **Instruction:** Appends a structured entry to `course-output/{course_name}/processing-log.md` following the format in Blueprint Section 7 (module name, timestamp, file table, output files, processing notes for flagged sections, heading summary per file). If log file does not exist: creates it with header `# Processing Log — {course_name}` then appends the entry.
- **Status:** ✅ Implemented

---

### FR-024: Completion Banner
**Requirement:** When all modules are complete, displays a completion banner with RAG pipeline drag-and-drop instructions.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 8
- **Section:** "Sub-task 8: Banner — Completion Flow"
- **Instruction:** If `completion.all_complete = true`: SAFE TO CLEAR CHAT banner includes completion instructions: "All modules complete! Drag course-output/{course_name}/ into claude-mcp-rag/course-files/. Then optionally send /orchestrate to reprocess any module."
- **Status:** ✅ Implemented

---

### FR-025: Reprocess Prompt
**Requirement:** After completion banner, displays a list of completed modules with an offer to reprocess any of them.

**Implemented in:** `workers/session-finalizer.md` — Sub-task 8
- **Section:** "Sub-task 8: Banner — Completion Flow (continued)"
- **Instruction:** When `all_complete = true`, after completion instructions: displays a numbered list of completed modules with prompt "Send /orchestrate to reprocess any module." User can then run `/orchestrate` and module-selector will accept a specific module name to reprocess.
- **Status:** ✅ Implemented

---

### FR-026: Large File Splitting
**Requirement:** Files larger than 100KB are processed across multiple `/orchestrate` sessions within the same module. The system pauses after the first segment with a DO NOT CLEAR CHAT banner; the user sends `/orchestrate` to continue.

**Implemented in:** `workers/content-classifier-planner.md` + `workers/transcript-cleaner.md` + `directors/PROCESS-DIRECTOR.md`
- **content-classifier-planner.md Section:** "Step 5: Large File Detection" — after classifying, checks each file's `size_bytes`. If >100KB: sets up `large_file_progress` schema in `current_module` (from Blueprint Section 3). Transformation worker is given a segment size limit.
- **transcript-cleaner.md Section:** "Step 6: Large File Mode" — if `large_file_progress.is_continuation = true`, receives "process from char offset N" instruction. Processes only next ~60,000 chars. Updates `large_file_progress.chars_processed`. Signals to PROCESS-DIRECTOR that this file needs another session. Displays DO NOT CLEAR CHAT banner.
- **PROCESS-DIRECTOR.md Section:** "Large File Continuation Path" — if `large_file_progress.is_continuation = true` at session start: skip module-selector and classifier-planner, go directly to transformation at the last file/offset. GAP-002 fix: large file partial write + final assembly logic added.
- **Status:** ✅ Implemented

---

### FR-027: Session Banners
**Requirement:** DO NOT CLEAR CHAT banner displayed whenever user input is pending or an oversized-file session must continue. SAFE TO CLEAR CHAT banner displayed whenever state is fully saved and the session can cleanly end.

**Implemented in:** Multiple workers, coordinated by `CEO-ORCHESTRATOR.md`

| Banner | Worker | Trigger Condition |
|--------|--------|-------------------|
| DO NOT CLEAR CHAT | `workers/question-generator.md` Sub-task 4 | After scan questions displayed; `user_input.pending = true` |
| DO NOT CLEAR CHAT | `workers/structure-analyzer.md` Step 3 | Existing output detected; awaiting overwrite confirmation |
| DO NOT CLEAR CHAT | `workers/session-finalizer.md` Sub-task 8 | `large_file_progress.is_continuation = true` |
| SAFE TO CLEAR CHAT | `workers/state-initializer.md` Step 6 | After `processing-state.json` fully written post-SCAN |
| SAFE TO CLEAR CHAT | `workers/session-finalizer.md` Sub-task 8 | After module fully written and state saved; `large_file_progress` not active |

- **CEO-ORCHESTRATOR.md Section:** "Session Banner Templates" — defines the exact banner text that all workers reference.
- **Status:** ✅ Implemented

---

### FR-028: Two-Command Surface
**Requirement:** The system exposes exactly `/start` and `/orchestrate`. No `/status` command.

**Implemented in:** `slash-commands/start.md` + `slash-commands/orchestrate.md` + `CEO-ORCHESTRATOR.md`
- **slash-commands/start.md:** Defines `/start`. Routes to CEO-ORCHESTRATOR.md SCAN PROTOCOL. Only command for SCAN phase.
- **slash-commands/orchestrate.md:** Defines `/orchestrate`. Passes `$ARGUMENTS` to CEO-ORCHESTRATOR.md. Handles: empty → PROCESS; "reset" → RESET PROTOCOL; response text → USER INPUT PROTOCOL.
- **CEO-ORCHESTRATOR.md Section:** "Command Routing" — routes exactly 4 scenarios through 2 commands. No `/status` route exists.
- **User decision:** Confirmed during intake as `active_decisions.status_command = "none_two_commands_only"`.
- **Status:** ✅ Implemented

---

## Final Assessment

**All 28 Functional Requirements are FULLY IMPLEMENTED.**

| Phase | FRs | Implemented | Gaps |
|-------|-----|-------------|------|
| SCAN | FR-001 to FR-009 | 9/9 | 0 |
| PROCESS Core | FR-010 to FR-014 | 5/5 | 0 |
| PROCESS Transform | FR-015 to FR-019 | 5/5 | 0 |
| PROCESS Finalize | FR-020 to FR-028 | 9/9 | 0 |
| **Total** | **28** | **28/28** | **0** |

No functional requirements are unimplemented or partially implemented.
