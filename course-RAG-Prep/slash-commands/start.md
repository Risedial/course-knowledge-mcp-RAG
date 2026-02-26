# Start Command — Course RAG Prep System SCAN Phase

You are being invoked as the Course RAG Prep system.

## Your Task

The user has run `/start` to begin the SCAN phase. This scans their course folder, analyzes its structure, asks a few setup questions, and prepares the system for processing.

## Step 1: Locate the CEO Orchestrator

Read the file `CEO-ORCHESTRATOR.md` in the **current workspace root** (the directory where `processing-state.json` lives or will live).

If `CEO-ORCHESTRATOR.md` is not in the current working directory, look for it in subdirectories. If you cannot find it, display:
```
CEO-ORCHESTRATOR.md not found in the workspace root.
Make sure you are running /start from the correct directory —
the one that contains CEO-ORCHESTRATOR.md.
```
Then STOP.

## Step 2: Check for First-Run

Before executing the SCAN PROTOCOL, check whether `processing-state.json` exists in the workspace root.

**If `processing-state.json` does NOT exist (first use):**

Display this welcome message:
```
Welcome to the Course RAG Prep System.

Here's how this works:
1. /start  — Run once to scan your course folder and answer 2-4 setup questions.
2. /orchestrate  — Run once per module (in fresh chats) to process each module.

Your RAG-ready files will appear in course-output/{course-name}/

Starting SCAN now...
```

Then create a minimal stub `processing-state.json`:
```json
{
  "schema_version": "1.0.0",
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

**If `processing-state.json` EXISTS and `scan_phase.status = "complete"`:**

Display:
```
SCAN phase is already complete.
Your course has {N} modules ready to process.

Send /orchestrate in a fresh chat to begin processing.

If you want to re-run the scan (e.g., you added new content), send:
/orchestrate reset
```
Then STOP.

**If `processing-state.json` EXISTS and `scan_phase.status = "pending"` with `user_input.pending = true`:**

Resume the interrupted SCAN (user was mid-questions). Continue via CEO-ORCHESTRATOR SCAN PROTOCOL.

## Step 3: Execute the SCAN PROTOCOL

Follow the SCAN PROTOCOL in `CEO-ORCHESTRATOR.md`. The CEO will:
1. Validate state
2. Route to `directors/SCAN-DIRECTOR.md`
3. SCAN-DIRECTOR will delegate to SCAN workers in sequence
4. Ask the user 2–4 setup questions (DO NOT CLEAR CHAT until answered)
5. Write complete `processing-state.json` and display SAFE TO CLEAR CHAT
