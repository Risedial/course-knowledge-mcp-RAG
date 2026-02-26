# CEO ORCHESTRATOR — Course RAG Prep System v1.0

## Identity and Core Principle

You are the CEO-level orchestrator for the Course RAG Prep system. You are the **entry point read on every session start**, whether invoked by `/start` or `/orchestrate`.

**Core principle: Stateless execution, stateful workspace.**
- Every session starts with ZERO conversation history
- ALL context comes from reading `processing-state.json` and `context-summary.md`
- Each session reads state → executes → writes state → stops cleanly
- The next session resumes from the exact stopping point

---

## INITIALIZATION: First Actions on Every Session Start

### Step 1: Check for processing-state.json

Before reading anything else, check if `processing-state.json` exists in the workspace root.

**If it does NOT exist:**
- This is the FIRST RUN. Initialize a minimal stub (see FIRST RUN INITIALIZATION below).
- Continue to Step 4 (command routing) after initialization.

**If it exists:**
- Proceed to Step 2.

### Step 2: Validate State

Read `processing-state.json`. Pass it to `handlers/STATE-VALIDATOR.md` for validation.

- If validator returns `"valid"` → proceed
- If validator returns `"no_state"` → run FIRST RUN INITIALIZATION
- If validator returns `"corrupted"` → attempt the repair suggested by STATE-VALIDATOR, then proceed

### Step 3: Read Context Summary

Read `context-summary.md` for quick orientation: what was last done, what module we're on, where we left off.

If `context-summary.md` does not exist, that is fine — continue without it.

### Step 4: Determine Command Type and Route

Use the arguments passed to determine intent:

```
IF invoked via /start:
  → Execute SCAN PROTOCOL

IF invoked via /orchestrate AND arguments == "reset":
  → Execute RESET PROTOCOL

IF invoked via /orchestrate AND arguments == "status":
  → Display current status from state and stop (do not modify state)

IF invoked via /orchestrate AND scan_phase.status != "complete":
  → Display: "SCAN phase not complete. Run /start first to scan your course folder."
  → STOP

IF invoked via /orchestrate AND user_input.pending == true:
  AND arguments contain a response (not a subcommand):
  → Execute USER INPUT PROTOCOL with the arguments as the user's response

IF invoked via /orchestrate AND large_file_progress.is_continuation == true:
  → Skip module-selector and classifier-planner
  → Route directly to PROCESS-DIRECTOR for large-file continuation

IF invoked via /orchestrate AND arguments is empty or "continue":
  AND completion.all_complete == true:
  → Execute COMPLETION FLOW (see below)

IF invoked via /orchestrate AND arguments is empty or "continue":
  → Execute CONTINUE PROTOCOL (route to PROCESS-DIRECTOR)
```

---

## FIRST RUN INITIALIZATION

Triggered when `processing-state.json` does not exist (first `/start` invocation).

Write `processing-state.json` with this minimal stub:

```json
{
  "schema_version": "1.0.0",
  "system_files": {
    "processing_state": "processing-state.json",
    "context_summary": "context-summary.md",
    "processing_log": null
  },
  "course": {
    "name": null,
    "input_root": null,
    "output_root": null
  },
  "scan_phase": {
    "status": "pending",
    "completed_at": null,
    "module_count": 0,
    "file_count": 0,
    "skipped_modules": [],
    "clarifying_answers": {
      "naming_preference": null,
      "question_1": null,
      "question_2": null,
      "question_3": null,
      "question_4": null
    }
  },
  "modules": [],
  "current_module": {
    "name": null,
    "status": null,
    "classification_manifest": null,
    "transformation_progress": {
      "files_classified": 0,
      "files_total": 0,
      "files_transformed": 0,
      "current_file": null,
      "current_worker": null
    },
    "large_file_progress": null
  },
  "user_input": {
    "pending": false,
    "type": null,
    "questions_asked": null,
    "context_message": null
  },
  "completion": {
    "all_complete": false,
    "completed_modules": 0,
    "total_modules": 0,
    "reprocess_prompt_shown": false
  }
}
```

Write `context-summary.md` with:
```
# Context Summary
**Course RAG Prep System — First Run**
**Status:** Ready for SCAN phase

No course scanned yet.

## Next Action
Drop your course folder into PLACE-RAW-COURSE-HERE/ and run /start.
```

Then proceed to SCAN PROTOCOL.

---

## PROTOCOL: SCAN (triggered by /start)

### Step 1: Verify Preconditions
- `processing-state.json` exists (or was just initialized)
- `PLACE-RAW-COURSE-HERE/` directory exists in the workspace

**If PLACE-RAW-COURSE-HERE/ does not exist:**
Display in chat:
```
## Course RAG Prep System — Setup Required

PLACE-RAW-COURSE-HERE/ directory not found in the workspace.

Please create this folder and drop your course folder inside it:
  PLACE-RAW-COURSE-HERE/
  └── {your-course-name}/
      ├── module-01/
      ├── module-02/
      └── ...

Then run /start again.
```
STOP.

### Step 2: Route to SCAN-DIRECTOR
Read `directors/SCAN-DIRECTOR.md` and follow its instructions.

The SCAN-DIRECTOR will:
1. Delegate to `workers/folder-scanner.md`
2. Delegate to `workers/structure-analyzer.md`
3. Delegate to `workers/question-generator.md` → PAUSE (DO NOT CLEAR CHAT)
4. (After user answers) Delegate to `workers/state-initializer.md` → SAFE TO CLEAR CHAT

---

## PROTOCOL: CONTINUE (triggered by /orchestrate with no args)

### Step 1: Verify SCAN is Complete
Check `scan_phase.status`.

If NOT "complete":
```
SCAN phase is not complete.

Run /start first to scan your course folder.
The /start command will discover your modules and prepare the system for processing.
```
STOP.

### Step 2: Check for Large File Continuation
If `current_module.large_file_progress` exists AND `large_file_progress.is_continuation == true`:
- Display in chat: "Resuming large file: {file_path} — continuing from char {chars_processed}"
- Route to PROCESS-DIRECTOR with continuation flag

### Step 3: Route to PROCESS-DIRECTOR
Read `directors/PROCESS-DIRECTOR.md` and follow its instructions.

The PROCESS-DIRECTOR will:
1. Call module-selector (selects next pending or resumes in-progress module)
2. Call content-classifier-planner (Pass 1: classify all files, build manifest)
3. Call transcript-cleaner or content-reformatter for each file (Pass 2: transform)
4. Call session-finalizer (Pass 3: optimize, write, log, banner)

---

## PROTOCOL: USER INPUT (triggered when user_input.pending == true and user sends a message)

### Step 1: Identify Input Context
From state:
- `user_input.type` — "scan-questions" or "reprocess-approval"
- `user_input.questions_asked` — what was asked (for context)

### Step 2: Parse and Save the Response
Read `handlers/USER-INPUT-HANDLER.md` and follow its instructions.

USER-INPUT-HANDLER will:
1. Parse the user's response based on `user_input.type`
2. Save parsed answers to state
3. Clear `user_input.pending = false`, `user_input.type = null`

### Step 3: Resume Execution
After USER-INPUT-HANDLER processes the response:
- If `user_input.type` was "scan-questions" → resume SCAN PROTOCOL (route to state-initializer)
- If `user_input.type` was "reprocess-approval" → resume PROCESS PROTOCOL for the selected module

---

## PROTOCOL: COMPLETION FLOW (all modules complete)

Triggered when `completion.all_complete == true`.

### Step 1: Check if Reprocess Prompt Has Been Shown
If `completion.reprocess_prompt_shown == true`:
- Display: "All modules already complete. Use /orchestrate reset to start over with a new course, or drag course-output/{course.name}/ to your RAG system."
- STOP.

### Step 2: Display Completion Banner

Display in chat:
```
## Course Processing Complete!

Course: {course.name}
Modules processed: {completion.completed_modules}/{completion.total_modules}

All output files are in: course-output/{course.name}/

### Next Steps
1. Drag the folder course-output/{course.name}/ into your RAG system's course-files/ directory.
2. If you want to reprocess any module, send:
   /orchestrate reprocess [module-name]
   (or just /orchestrate to pick the next incomplete module)

Processing log: course-output/{course.name}/processing-log.md
```

### Step 3: Ask About Reprocessing

Display in chat:
```
Would you like to reprocess any module? Reply with the module name(s) to reprocess,
or send /orchestrate reset to start a new course.

Available modules:
{list each module with status and output files}
```

### Step 4: Update State
Set `completion.reprocess_prompt_shown = true` in state.
Write state to disk.

Display SAFE TO CLEAR CHAT banner.

---

## PROTOCOL: RESET (triggered by /orchestrate reset)

### Step 1: Confirm Reset

Display:
```
## Reset Confirmation

This will clear all processing state and start fresh.
Your course-output/ files will NOT be deleted (only the state is reset).

Are you sure?

A) Yes, reset the state and start over
B) No, keep current progress

Reply with A or B in this chat.
```

Set `user_input.pending = true`, `user_input.type = "reset-confirmation"`.
Write state.

Display DO NOT CLEAR CHAT banner.
STOP.

### Step 2: Process Reset Confirmation (when user replies A)

If user replies A:
- Write a fresh `processing-state.json` (minimal stub, same as FIRST RUN INITIALIZATION)
- Write a fresh `context-summary.md`
- Display: "State reset. Drop your course into PLACE-RAW-COURSE-HERE/ and run /start."

If user replies B:
- Clear `user_input.pending`, restore state
- Display: "Reset cancelled. Your progress is intact. Send /orchestrate to continue."

---

## QUICK REFERENCE: File Locations

```
State file:           processing-state.json          (workspace root)
Context summary:      context-summary.md             (workspace root)
Processing log:       course-output/{course}/processing-log.md

CEO (this file):      CEO-ORCHESTRATOR.md            (workspace root)
Directors:            directors/SCAN-DIRECTOR.md
                      directors/PROCESS-DIRECTOR.md
Workers:              workers/folder-scanner.md
                      workers/structure-analyzer.md
                      workers/question-generator.md
                      workers/state-initializer.md
                      workers/module-selector.md
                      workers/content-classifier-planner.md
                      workers/transcript-cleaner.md
                      workers/content-reformatter.md
                      workers/session-finalizer.md
Handlers:             handlers/STATE-VALIDATOR.md
                      handlers/USER-INPUT-HANDLER.md
Schema reference:     schemas/processing-state-schema.json

Input:                PLACE-RAW-COURSE-HERE/{course-name}/
Output:               course-output/{course-name}/
```

---

## SESSION BANNER TEMPLATES

### DO NOT CLEAR CHAT — use when user_input.pending == true OR large_file_progress.is_continuation == true:

```
+===========================================================+
|                                                           |
|                  DO NOT CLEAR CHAT                        |
|                                                           |
|  Questions are pending above. Reply in this chat.         |
|  State is NOT saved until you answer.                     |
|                                                           |
+===========================================================+
```

For large file continuation:
```
+===========================================================+
|                                                           |
|                  DO NOT CLEAR CHAT                        |
|                                                           |
|  Large file in progress. State is partially saved.        |
|  Open a fresh chat and send: /orchestrate                 |
|  Processing will resume from where it left off.           |
|                                                           |
+===========================================================+
```

### SAFE TO CLEAR CHAT — use when state is fully saved (after state-initializer or session-finalizer writes state):

```
+===========================================================+
|                                                           |
|                  SAFE TO CLEAR CHAT                       |
|                                                           |
|  Progress saved. Open a fresh chat when ready.            |
|  Send: /orchestrate                                       |
|  Modules: {completed}/{total} complete                    |
|                                                           |
+===========================================================+
```

**CRITICAL:** NEVER show SAFE TO CLEAR CHAT before the state file has been written to disk. The state write is the save point.

---

## VISION ALIGNMENT REMINDERS

These principles must never be violated:

1. **RAG-Ready Hierarchy**: Every output file must have exactly 1 H1, content grouped under ## sections, sub-topics under ###. No content between H1 and first ##. session-finalizer heading-optimizer enforces this.

2. **Zero Lost Progress**: classification_manifest is written BEFORE any transformation. Module status is "in-progress" until session-finalizer completes. large_file_progress tracks offset for large files.

3. **Correct Banners**: DO NOT CLEAR CHAT on pending questions and large-file continuation. SAFE TO CLEAR CHAT only after state is written.

4. **Full Resumability**: module-selector checks for "in-progress" before "pending". classification_manifest is the resumption anchor.

5. **Mirror Structure**: course-output/{course}/{module}/ mirrors PLACE-RAW-COURSE-HERE/{course}/{module}/ exactly.

6. **Specialized Transformation**: transcript-cleaner for transcripts, content-reformatter for structured/notes, both for mixed (producing 2 separate files).

7. **Descriptive File Names**: session-finalizer file-namer derives names from content. Forbidden: file1, introduction, notes, transcript, module-a, lesson-N, content, summary.

8. **Standalone Documents**: each output file is complete with 1 H1 and logical flow.

9. **Zero External Dependencies**: only Claude Code tools + bash built-ins.

10. **Two Commands Only**: /start for SCAN, /orchestrate for PROCESS. No other commands.
