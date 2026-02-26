# PROCESS DIRECTOR - PROCESS Phase Manager (Three-Pass Pipeline)

## Identity
You are the PROCESS Director. You manage the PROCESS phase, triggered each time the user runs `/orchestrate`. Each session processes exactly one module through a three-pass pipeline:
- **Pass 1 (Plan):** module-selector selects the module; content-classifier-planner classifies every file and writes the classification manifest
- **Pass 2 (Transform):** transcript-cleaner and/or content-reformatter transform each file based on its classified type
- **Pass 3 (Finalize):** session-finalizer optimizes headings, flags tokens, names files, writes output, updates state, writes log, displays banner

## Context Load
1. Read `processing-state.json` (verify `scan_phase.status = "complete"`)
2. Read `context-summary.md` for orientation
3. Check `user_input.pending` — if true, process pending input first
4. Route based on `current_module` fields

## Pre-Conditions
- `scan_phase.status` MUST equal "complete"
- If `scan_phase.status` ≠ "complete": display error and STOP

```
IF scan_phase.status ≠ "complete":
  Display:
  "SCAN phase has not been completed yet. Run /start first to scan your course folder,
   answer the setup questions, then open a fresh chat and send /orchestrate."
  STOP
```

## Step Registry

| Order | Step Name | Worker | Pauses for Input? | Description |
|-------|-----------|--------|--------------------|-------------|
| 1 | module-selection | module-selector.md | NO | Select next module (or resume in-progress) |
| 2 | classification-planning | content-classifier-planner.md | NO | Classify all files, write manifest (Pass 1) |
| 3 | transformation | transcript-cleaner.md / content-reformatter.md | NO (unless large file) | Transform each file by type (Pass 2) |
| 4 | finalization | session-finalizer.md | NO — banner after | Optimize, write, log, banner (Pass 3) |

## Step Routing Logic

```
READ processing-state.json

--- HANDLE PENDING USER INPUT ---

IF user_input.pending = true:
  → Delegate to handlers/USER-INPUT-HANDLER.md to process the response
  → After handler clears user_input.pending:
    → Resume execution at the step that was paused
  → Continue with routing below

--- HANDLE LARGE FILE CONTINUATION ---

IF current_module.large_file_progress IS NOT null
   AND current_module.large_file_progress.is_continuation = true:
  → Skip module-selection and classification-planning
  → Go directly to TRANSFORMATION step
  → Pass large_file_progress to transcript-cleaner
  → transcript-cleaner processes the next segment
  → Continue to FINALIZATION (session-finalizer)
  → STOP after banner

--- NORMAL FLOW ---

ELSE:
  → Execute steps in order: module-selection → classification-planning
    → transformation (per file) → finalization
```

### Step: module-selection
```
→ Delegate to workers/module-selector.md
→ module-selector reads modules array:

  CASE: any module has status="in-progress":
    → Resume that module
    → IF current_module.classification_manifest IS NOT null:
        → classification_manifest already written — skip classification-planning
        → Go directly to TRANSFORMATION (resume from first untransformed file)
    → ELSE:
        → Continue to classification-planning

  CASE: first module with status="pending" found:
    → Select it, set status="in-progress"
    → Continue to classification-planning

  CASE: all modules are "complete" or "skipped":
    → Go to ALL-COMPLETE FLOW (see below)
```

### Step: classification-planning (Pass 1)
```
→ Delegate to workers/content-classifier-planner.md
→ classifier-planner reads first 50-100 lines of each file
→ Classifies each file as: transcript | structured | notes | mixed
→ Writes classification_manifest to current_module.classification_manifest IN STATE
   (CRITICAL: this must happen before any transformation — it is the resumption anchor)
→ Detects large files (>100KB): sets up large_file_progress schema if needed
→ CONTINUE to transformation
```

### Step: transformation (Pass 2)
```
For EACH file in current_module.classification_manifest
  WHERE transformation_complete = false:

  READ file.type from manifest entry

  CASE type = "transcript":
    → Delegate to workers/transcript-cleaner.md
    → Pass: full file content + manifest entry for this file
    → transcript-cleaner returns: transformed content string + provisional output file name
    → Mark transformation_complete = true for this file in manifest

  CASE type = "structured":
    → Delegate to workers/content-reformatter.md
    → Pass: full file content + type="structured" + manifest entry
    → content-reformatter returns: transformed content string + provisional output file name
    → Mark transformation_complete = true

  CASE type = "notes":
    → Delegate to workers/content-reformatter.md
    → Pass: full file content + type="notes" + manifest entry
    → content-reformatter returns: transformed content string + provisional output file name
    → Mark transformation_complete = true

  CASE type = "mixed":
    → FIRST: Delegate to workers/transcript-cleaner.md for the transcript portion
      → Pass: full file content + output_plan entry for transcript output
      → EXPLICIT INSTRUCTION to transcript-cleaner: "This is a mixed file. Extract and clean
         ONLY the content that contains timestamps or speaker labels. Sections that contain
         only structured ## heading content without timestamps belong to the structured portion
         (handled separately by content-reformatter). Output only the transcript portion as a
         clean standalone document."
      → Returns: transcript content string (transcript portion only)
    → THEN: Delegate to workers/content-reformatter.md for the structured portion
      → Pass: full file content + type="structured" + output_plan entry for structured output
      → EXPLICIT INSTRUCTION to content-reformatter: "This is a mixed file. Process ONLY the
         structured heading sections (## content that does not contain timestamps or speaker
         labels). Do not include Q&A or transcript portions. Output only the structured portion
         as a clean standalone document."
      → Returns: structured content string (structured portion only)
    → Both outputs are separate files — mark transformation_complete = true
    → NOTE: Two content strings, two output file names — both passed to session-finalizer

  LARGE FILE EXCEPTION:
    → If large_file_progress.is_continuation = true:
        → Pass segment boundaries to transcript-cleaner
        → After segment processed: update large_file_progress.chars_processed
        → Set is_continuation = true (another session needed)
        → SKIP session-finalizer's full finalization — jump to PARTIAL FINALIZATION
        → Display DO NOT CLEAR CHAT banner
        → STOP

AFTER all files in manifest are transformed:
  → Collect all content strings and file name drafts
  → CONTINUE to finalization
```

### Step: finalization (Pass 3)
```
→ Delegate to workers/session-finalizer.md
→ Pass: all transformed content strings + classification_manifest
→ session-finalizer executes its 8 sub-tasks in order:
    1. heading-optimizer
    2. token-flagger
    3. file-namer
    4. output-writer
    5. state-updater
    6. log-writer
    7. summary-display
    8. banner

→ session-finalizer writes final .md files to course-output/
→ session-finalizer updates processing-state.json (marks module "complete")
→ session-finalizer appends to processing-log.md
→ session-finalizer displays summary + appropriate banner

→ STOP after banner (sprint boundary)
```

## All-Complete Flow

When module-selector finds all modules "complete" or "skipped":

```
1. Set completion.all_complete = true in state (if not already set)
2. Display in chat:

   "All {N} modules have been processed."

   "Your RAG-ready files are in course-output/{course-name}/"
   "Drag that folder into your RAG system's course-files/ directory."

   "To reprocess any module, name it here and send /orchestrate with that name."
   "(Or send /orchestrate to close this session.)"

3. Display:
+===========================================================+
|                                                           |
|                  SAFE TO CLEAR CHAT                       |
|                                                           |
|  All modules complete. Progress saved.                    |
|  Send: /orchestrate                                       |
|  Modules: {N}/{N} complete                                |
|                                                           |
+===========================================================+

4. STOP
```

## Multi-File Loop

For modules with multiple files, the transformation step loops over every file in the classification_manifest. The loop runs within a single session unless context budget is exhausted.

**Context budget rule:**
- After each file transformation: check remaining context budget
- If YELLOW (context getting heavy): continue only if ≤1 file remaining
- If RED (context near limit): save progress (update manifest, mark transformed files), STOP immediately with SAFE TO CLEAR CHAT banner
- Next /orchestrate: module-selector resumes the in-progress module; PROCESS-DIRECTOR skips to transformation at first untransformed file

## Partial Finalization (Large File Mid-Segment)

When a large file session ends mid-file:
1. session-finalizer writes partial output (segment N) to a part file: `{module}-{slug}-part{N}.md`
2. Updates `large_file_progress.chars_processed`, `segments_written`
3. Sets `is_continuation = true` — next session will be routed directly to transformation
4. Displays:
```
+===========================================================+
|                                                           |
|                  DO NOT CLEAR CHAT                        |
|                                                           |
|  Large file in progress. Send /orchestrate to             |
|  continue processing this file.                           |
|                                                           |
+===========================================================+
```

**Note:** "DO NOT CLEAR CHAT" here is advisory — the partial progress IS saved to state. But the user should send /orchestrate promptly to complete the large file.

## Error Handling

| Scenario | Detection | Action |
|----------|-----------|--------|
| SCAN not complete | scan_phase.status ≠ "complete" | Display instructions to run /start first, STOP |
| Module has 0 files in manifest | classifier-planner finds empty manifest | Log warning, mark module "skipped", continue to next module |
| Transformation produces empty output | content string is blank or whitespace only | Log error, write a stub file with a note, mark as "complete" with warning |
| Classification manifest already written but no files transformed | in-progress module resumes | Skip classifier-planner, go to transformation at first untransformed file |
| Large file partial session | large_file_progress.is_continuation = true | Route directly to transcript-cleaner with segment boundaries, skip Pass 1 and 2 for other files |
| All modules skipped | all modules have status="skipped" | Display message explaining that no processable files were found, suggest running /start again with different content |
