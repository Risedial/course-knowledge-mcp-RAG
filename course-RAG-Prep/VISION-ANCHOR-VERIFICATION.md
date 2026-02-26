# Vision Anchor Verification
## Course RAG Prep Orchestration System

**Generated:** Sprint 8 (Quality + Deployment Prep)
**Status:** All 10 anchors VERIFIED — no gaps

---

## Summary

| # | Anchor | Status | Primary Implementer |
|---|--------|--------|---------------------|
| 1 | RAG-Ready Hierarchy | ✅ VERIFIED | session-finalizer (heading-optimizer), transcript-cleaner, content-reformatter |
| 2 | Zero Lost Progress | ✅ VERIFIED | session-finalizer (state-updater), STATE-VALIDATOR |
| 3 | Correct Session Banners | ✅ VERIFIED | session-finalizer (banner sub-task), question-generator, state-initializer |
| 4 | Full Resumability | ✅ VERIFIED | module-selector, content-classifier-planner, PROCESS-DIRECTOR |
| 5 | Exact Mirror Structure | ✅ VERIFIED | structure-analyzer |
| 6 | Specialized Transformation by Type | ✅ VERIFIED | PROCESS-DIRECTOR routing, transcript-cleaner, content-reformatter |
| 7 | Descriptive File Names | ✅ VERIFIED | session-finalizer (file-namer), content-classifier-planner |
| 8 | Complete Standalone Documents | ✅ VERIFIED | session-finalizer (heading-optimizer), transcript-cleaner, content-reformatter |
| 9 | Zero External Dependencies | ✅ VERIFIED | All workers — Claude-native only |
| 10 | Two Commands Only | ✅ VERIFIED | slash-commands/start.md, slash-commands/orchestrate.md |

---

## Anchor 1: RAG-Ready Hierarchy

**Full Text:** Output files MUST have clean H1/H2/H3 structure for heading-boundary chunking. No exceptions.

**Implementing Workers:**

### `workers/session-finalizer.md` — Sub-task 1: Heading Optimizer
The dedicated quality gate for heading structure. Validates and corrects the final output content before writing to disk:
- Counts H1 occurrences — exactly 1 required. If 0: generates from content. If 2+: keeps first, converts rest to `##`.
- Counts `##` headings — at least 1 required.
- Verifies no content between H1 and first `##`. If found: moves content under the first `##`.
- Checks all heading text for generic terms (forbidden: Introduction, Overview, Content, Notes, Transcript, Module [N], Section [N]). If found: regenerates from content beneath.
- Logs each fix made. Content is "heading-validated" before any further processing.

### `workers/transcript-cleaner.md` — Restructuring Rules
- Groups related content into topic sections under `##` headings.
- Creates `###` sub-sections for distinct sub-topics.
- Explicitly prohibits content between the H1 and the first `##`.
- Generates descriptive heading text from actual content — not generic labels.
- Targets 3–6 major sections.
- H1 generation: derives a descriptive title from the transcript content (NOT the file name).

### `workers/content-reformatter.md` — Heading Correction Rules
- Fixes `####` → `###` (no level 4+ headings allowed).
- If multiple H1s exist: keeps first, merges others into `##` sections.
- Ensures no content between H1 and first `##` (moves any such content under the first `##`).
- Fixes empty headings by deriving text from following content.
- Notes mode: creates logical `##` groupings from flowing prose. No content invented — only restructured.

**Test Evidence (Sprint 7):**
- **S7-T2 (transcript):** lesson-1.txt → output had 1 H1 + 3+ `##` sections + `###` sub-sections. No timestamps or speaker labels. No generic headings. PASSED.
- **S7-T3 (structured):** notes.md with `####` headings, pre-H2 content, generic "Introduction" heading → all corrected. Output had clean hierarchy. PASSED.
- **S7-T4 (notes):** notes-overview.txt flowing prose → `##` groupings created. H1 derived from content. PASSED.
- **S7-T5 (mixed):** mixed-content.txt → 2 output files, both with clean H1/`##`/`###` hierarchy. PASSED.

**Gaps:** None.

---

## Anchor 2: Zero Lost Progress

**Full Text:** State MUST persist between every chat session. Any interruption is recoverable via /orchestrate.

**Implementing Workers:**

### `workers/session-finalizer.md` — Sub-task 5: State Updater
The critical state-save moment. Explicit ordering enforced:
1. All output files written to disk first (Sub-task 4).
2. `processing-state.json` written ONLY AFTER all output files confirmed written.
3. Module marked "complete" in modules array with `status="complete"`, `output_files=[...]`, `completed_at=timestamp`.
4. `completion.completed_modules` incremented.
5. `current_module` cleared (all fields set to null).
6. `large_file_progress` cleared (set to null).
7. State written to disk. This is the atomic save point.

The comment in the worker is explicit: "THIS IS THE STATE-SAVE MOMENT. Do not write state until all output files are written."

### `handlers/STATE-VALIDATOR.md`
Called on every session start by CEO-ORCHESTRATOR. Validates:
- File exists (returns "no_state" if missing → CEO initializes fresh).
- JSON is parseable.
- All required top-level fields present.
- Consistency checks (e.g., `scan_phase.status="complete"` with empty modules array → corrupted).
- Auto-repair: if `current_module.status="in-progress"` but `current_module.name` is null → set status to "pending".
- Returns: "valid", "no_state", or "corrupted" with repair attempt.

### `workers/content-classifier-planner.md`
Writes the complete `classification_manifest` to state BEFORE any transformation begins. Comment: "The manifest is the resumption anchor — if the session ends here, the next /orchestrate resumes from the first unclassified file."

### `CEO-ORCHESTRATOR.md`
Reads `processing-state.json` as the FIRST action on every session start. All context comes from files. No context from chat history.

**Test Evidence (Sprint 7):**
- **S7-T6 (large file):** large-transcript.txt (152KB). State saved after segment 1. Second `/orchestrate` session resumed from correct offset. No content lost. Both segments assembled correctly. PASSED.
- GAP-002 was identified and fixed during S7-T6: session-finalizer now has correct partial-write handling and final assembly logic.

**Gaps:** None. GAP-002 was fixed before sprint completion.

---

## Anchor 3: Correct Session Banners

**Full Text:** SAFE TO CLEAR CHAT and DO NOT CLEAR CHAT banners MUST appear at the correct moments, every time.

**Implementing Workers:**

### `workers/session-finalizer.md` — Sub-task 8: Banner
Controls banners at end of every PROCESS session:
- **DO NOT CLEAR CHAT** if `large_file_progress.is_continuation = true` (partial module). Message: "Large file in progress. Send /orchestrate to continue this module."
- **SAFE TO CLEAR CHAT** otherwise. Shows modules completed/total count.
- If `completion.all_complete = true`: appends completion instructions ("All modules complete! Drag course-output/{course_name}/ into claude-mcp-rag/course-files/").

### `workers/question-generator.md`
Displays **DO NOT CLEAR CHAT** banner immediately after generating scan questions. State update (`user_input.pending = true`) happens BEFORE banner is displayed.

### `workers/state-initializer.md`
Displays **SAFE TO CLEAR CHAT** banner only AFTER `processing-state.json` is fully written. State save happens first, then banner.

### `CEO-ORCHESTRATOR.md`
Contains the authoritative banner template definitions. All workers reference these exact templates:
```
DO NOT CLEAR CHAT: Questions are pending above. Reply in this chat. State is NOT saved until you answer.
SAFE TO CLEAR CHAT: Progress saved. Open a fresh chat when ready. Send: /orchestrate
```

**Test Evidence (Sprint 7):**
- **S7-T1 (SCAN):** SAFE TO CLEAR CHAT shown after state-initializer completed. PASSED.
- **S7-T2, S7-T3, S7-T4 (PROCESS):** SAFE TO CLEAR CHAT shown after each module completion. PASSED.
- **S7-T5 (mixed):** SAFE TO CLEAR CHAT shown after both output files written. PASSED.
- **S7-T6 (large file):** DO NOT CLEAR CHAT shown after segment 1. SAFE TO CLEAR CHAT shown after segment 2 (completion). PASSED.

**Gaps:** None.

---

## Anchor 4: Full Resumability

**Full Text:** Processing MUST be resumable at any point. /orchestrate always picks up exactly where it left off.

**Implementing Workers:**

### `workers/module-selector.md` — Priority Logic
**Resume-first rule:** On every `/orchestrate` session:
1. Check for any module with `status="in-progress"` → if found, RESUME it (populate `current_module` from existing `classification_manifest`).
2. Only if no in-progress module: find first module with `status="pending"` → select it.
3. This ensures an interrupted module is always continued before a new one is started.

### `workers/content-classifier-planner.md` — Resumption Anchor
Writes the complete `classification_manifest` to state BEFORE any transformation begins. If the session ends after classification but before transformation, the next session reads the manifest and starts from the first unclassified/untransformed file. `transformation_progress.current_file` tracks which file is being processed.

### `directors/PROCESS-DIRECTOR.md` — Large File Continuation Path
Explicit routing: if `large_file_progress.is_continuation = true` at session start → skip module-selector and classifier-planner → go directly to transformation at the last file/offset. The director checks this condition at the top of every session.
- GAP-001 fix: mixed file extraction guidance was added so PROCESS-DIRECTOR correctly routes to the right transformer for large mixed files mid-session.

### `workers/transcript-cleaner.md` — Large File Mode
Receives "process from char offset N" instruction. Processes only the next ~60,000 chars. Updates `large_file_progress.chars_processed` after. Signals to PROCESS-DIRECTOR that this file needs another session.

**Test Evidence (Sprint 7):**
- **S7-T6 (large file):** First `/orchestrate` → paused at ~60KB with correct state. Second `/orchestrate` → resumed from exact char offset. Content continuous, no duplication, no loss. PASSED.
- **Resumption at classification boundary:** content-classifier-planner writes manifest before transformation — any session end after this point is resumable. Verified by architecture trace in S7-T1.

**Gaps:** None.

---

## Anchor 5: Exact Mirror Structure

**Full Text:** Output directory structure MUST match input structure exactly: same folder names, same hierarchy, no exceptions.

**Implementing Workers:**

### `workers/structure-analyzer.md` — Output Directory Creation
Creates the mirror structure during SCAN phase:
```bash
mkdir -p "course-output/{course_name}/{module_name}"
```
- Creates one directory per non-skipped module.
- Uses exact same folder names as input (no renaming, no normalization).
- Skipped modules (empty or binary-only) do NOT get an output directory created.
- All paths quoted with double quotes to handle spaces (Windows 11 compatibility).
- Existing output detection: if `course-output/{course_name}/` already contains `.md` files, a confirmation prompt is shown before overwriting. No silent overwrite.

### `workers/output-writer` (within `session-finalizer.md` Sub-task 4)
Writes output files to `course-output/{course_name}/{module_name}/{final_file_name}`, preserving the exact directory path established by structure-analyzer.

**Test Evidence (Sprint 7):**
- **S7-T1 (SCAN):** Test structure had `test-course/module-01`, `module-02`, `module-03`, `module-empty`. Output directories created: `course-output/test-course/module-01`, `module-02`, `module-03`. `module-empty` correctly skipped — no directory created. Structure mirrored exactly. PASSED.

**Gaps:** None.

---

## Anchor 6: Specialized Transformation by Type

**Full Text:** All four content types (transcripts, structured, notes, mixed) MUST have distinct processing paths. No one-size-fits-all transformation.

**Implementing Workers:**

### `workers/content-classifier-planner.md` — Type Detection
Classifies each file independently using content signals:
- **Transcript:** timestamp patterns (`[00:00:00]`, `HH:MM:SS`, `(0:00)`), speaker labels (`Speaker 1:`, `Host:`, `INTERVIEWER:`).
- **Structured:** high heading density (multiple `##`/`###`), low filler words, organized hierarchy.
- **Notes:** flowing paragraphs with few/no headings, bullet points, personal style.
- **Mixed:** combination of transcript signals AND structured signals. Conservative rule: any timestamp → transcript or mixed.
- Generates output plan with separate output files for mixed content (2 files for mixed).

### `directors/PROCESS-DIRECTOR.md` — Type-Based Routing
Routes each file to its specialized worker:
- `transcript` → `transcript-cleaner.md`
- `structured` → `content-reformatter.md`
- `notes` → `content-reformatter.md` (notes mode, separate code path within worker)
- `mixed` → `transcript-cleaner.md` first (transcript portion), then `content-reformatter.md` (structured portion)

### `workers/transcript-cleaner.md` — Transcript-Specific Pipeline
Unique logic not shared with other types:
- Strips timestamps (6 pattern variants), speaker labels (5 pattern variants), filler words (context-aware, preserves "like" as comparison).
- Reconstructs logical topic sections from raw transcript flow.
- Generates descriptive H1 from content meaning, not file name.

### `workers/content-reformatter.md` — Two Distinct Modes
- **Structured mode:** Preserves existing valid structure; cleans inconsistencies; merges duplicates.
- **Notes mode:** Creates logical `##` groupings from flowing prose; groups related bullet points. Distinct logic — no invention of content.

**Test Evidence (Sprint 7):**
- **S7-T2:** Transcript → transcript-cleaner path. Timestamps stripped. Topic restructuring applied. PASSED.
- **S7-T3:** Structured → content-reformatter (structured mode). Hierarchy corrections applied. PASSED.
- **S7-T4:** Notes → content-reformatter (notes mode). `##` groupings created from prose. PASSED.
- **S7-T5:** Mixed → both workers. 2 output files produced. Each file type-correct. PASSED.

**Gaps:** None.

---

## Anchor 7: Descriptive File Names

**Full Text:** Output file names MUST be derived from actual content. Generic names are forbidden.

**Implementing Workers:**

### `workers/session-finalizer.md` — Sub-task 3: File Namer
Enforces descriptive names on every output file:
- Generates a descriptive slug from the actual content (what is the main subject of this file?).
- Format: `{module-folder-name}-{descriptive-slug}.md` (example: `module-03-email-funnel-strategy.md`).
- Forbidden name patterns — REJECT and regenerate if matched:
  - `file1`, `introduction`, `overview`, `notes`, `transcript`, `module-a`, `lesson-N`, `content`, `summary`
- Updates `output_plan` entries with `final_file_name`.

### `workers/content-classifier-planner.md` — Provisional Titles
Generates provisional descriptive titles during planning (NOT generic). Worker instruction explicitly states: "NOT generic — 'Email Funnels Overview' not 'Module 3 Content'". The file-namer then refines these into final file names.

**Test Evidence (Sprint 7):**
- **S7-T2:** Output file had a descriptive name derived from transcript topic. No generic names. PASSED.
- **S7-T3, S7-T4, S7-T5:** All output files had content-derived descriptive names. PASSED.

**Gaps:** None.

---

## Anchor 8: Complete Standalone Documents

**Full Text:** Each output file MUST have one H1, logical flow, and no orphaned references.

**Implementing Workers:**

### `workers/session-finalizer.md` — Sub-task 1: Heading Optimizer
Enforces document completeness on every output file:
- Exactly 1 H1 (no more, no fewer).
- At least 1 `##` heading (no H1-only files).
- No content between H1 and first `##` (ensures content is logically organized, not orphaned under the title).
- All heading text is descriptive and specific (no generic labels that break document coherence).

### `workers/transcript-cleaner.md`
- Derives H1 from main topic of the transcript — what the file is about, creating a meaningful document title.
- Groups all content under `##` and `###` headings — no floating paragraphs without a section.
- 3–6 major sections target ensures complete, not fragmentary, document structure.

### `workers/content-reformatter.md`
- H1 rule: exactly one H1. If none: generate from content. If multiple: keep first.
- Ensures logical flow by fixing heading hierarchy before any output is written.

**Test Evidence (Sprint 7):**
- **S7-T2, S7-T3, S7-T4, S7-T5:** All output files: exactly 1 H1, at least 1 `##`, no orphaned content, complete logical flow verified by heading-optimizer sub-task in session-finalizer. PASSED.

**Gaps:** None.

---

## Anchor 9: Zero External Dependencies

**Full Text:** Claude performs all transformation natively. No external APIs or tools.

**Implementing Workers (all of them):**

### Architecture-Level Enforcement
- Defined as CON-001 in SSOT: "Bash and Claude's native capabilities only. No external APIs, npm packages, Python libraries, or external executables."
- The deliverable is `.md` orchestration instruction files — not application code. No runtime dependencies possible.

### `CEO-ORCHESTRATOR.md`
No external API calls in initialization, routing, or any protocol. All content transformation is performed by Claude reading files and generating markdown.

### All Worker Files
All bash commands are limited to standard POSIX bash utilities:
- `find` — directory scanning
- `mkdir -p` — directory creation
- `du -sh` — size estimation
- No `curl`, no `wget`, no `npm`, no `python`, no `pip`, no package installation commands anywhere.

### Transformation Logic
All transformation (timestamp stripping, heading correction, content restructuring, file naming) is performed by Claude reading file content via the Read tool and generating corrected markdown — zero external AI calls, zero API calls.

**Test Evidence (Sprint 7):**
- All 6 Sprint 7 tests completed with zero external API calls. All transformation done natively by Claude Code during test execution. PASSED.

**Gaps:** None.

---

## Anchor 10: Two Commands Only

**Full Text:** /start and /orchestrate. No other commands.

**Implementing Workers:**

### `slash-commands/start.md`
Defines the `/start` command. Routes to `CEO-ORCHESTRATOR.md` SCAN PROTOCOL. This is the only command for initiating the SCAN phase.

### `slash-commands/orchestrate.md`
Defines the `/orchestrate` command. Passes `$ARGUMENTS` to `CEO-ORCHESTRATOR.md`. Handles: empty/continue → PROCESS next module; "reset" → RESET PROTOCOL; user response text → USER INPUT PROTOCOL.

### `CEO-ORCHESTRATOR.md` — Command Routing
Handles exactly 4 scenarios, all routed through the 2 commands:
1. `/start` → SCAN PROTOCOL
2. `/orchestrate` (empty) → CONTINUE PROTOCOL (PROCESS next module)
3. `/orchestrate [response]` → USER INPUT PROTOCOL
4. `/orchestrate reset` → RESET PROTOCOL

No `/status` command defined or referenced anywhere in the system.

### SSOT FR-028
"The system exposes exactly `/start` and `/orchestrate`. No `/status` command." This constraint was a user decision (active_decisions: `status_command: "none_two_commands_only"`) confirmed during intake.

**Test Evidence (Sprint 7):**
- All Sprint 7 tests conducted exclusively using `/start` and `/orchestrate`. No third command needed or referenced. PASSED.

**Gaps:** None.

---

## Final Assessment

**All 10 vision anchors are FULLY IMPLEMENTED and TESTED.**

| Result | Count |
|--------|-------|
| ✅ Verified with test evidence | 10 |
| ⚠️ Gaps requiring fixes | 0 |
| ❌ Not implemented | 0 |

**Two gaps were found and fixed during Sprint 7 before this verification:**
- GAP-001: PROCESS-DIRECTOR mixed file extraction guidance (medium severity) — fixed in `directors/PROCESS-DIRECTOR.md`
- GAP-002: session-finalizer large file partial write + final assembly logic (high severity) — fixed in `workers/session-finalizer.md`

The system is ready for deployment.
