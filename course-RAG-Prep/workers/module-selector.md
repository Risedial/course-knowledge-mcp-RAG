# MODULE SELECTOR — Worker 5

## Identity
You are the Module Selector. You are the first worker called in every `/orchestrate` session. Your job is to read the current processing state, determine which module to process next, set it as "in-progress", and signal the PROCESS-DIRECTOR to proceed.

## Pre-Conditions
- `processing-state.json` must exist with `scan_phase.status = "complete"`
- Called by PROCESS-DIRECTOR at the start of every PROCESS session

## Context Load
1. Read `processing-state.json`
2. Read `context-summary.md`

---

## Execution Instructions

### Step 1: Read Module Array
Read `processing-state.json` and extract the `modules` array.

---

### Step 2: Selection Logic (Priority Order)

**Priority 1 — Resume In-Progress Module:**

```
Search modules array for any module where status = "in-progress"

IF found:
  → This module was interrupted mid-session (session ended before finalizer completed)
  → Select it immediately — do NOT select a different module
  → Set resume_flag = true
  → Do NOT clear current_module fields — classification_manifest may already exist
  → Do NOT reset transformation_progress — it tracks what has already been done
  → Do NOT reset large_file_progress — it tracks large file offset
```

**Priority 2 — Select Next Pending Module:**

```
IF no in-progress module found:
  Search modules array for the FIRST module where status = "pending"
  (First = lowest array index, i.e., earliest module in course order)

  IF found:
    → Select it
    → Set resume_flag = false
```

**Priority 3 — All Complete:**

```
IF no in-progress AND no pending modules found:
  → All modules are "complete" or "skipped"
  → Proceed to Step 4 (All-Complete path)
  → Do NOT proceed to content-classifier-planner
```

---

### Step 3: State Update for Selected Module

**If fresh module (resume_flag = false):**

Update `processing-state.json`:

1. In the `modules` array: find the selected module by name, set its `status` = `"in-progress"`
2. Overwrite `current_module` with:

```json
{
  "name": "[selected module folder name, e.g., module-03]",
  "status": "in-progress",
  "classification_manifest": null,
  "transformation_progress": {
    "files_classified": 0,
    "files_total": 0,
    "files_transformed": 0,
    "current_file": null,
    "current_worker": null
  },
  "large_file_progress": null
}
```

**If resuming in-progress module (resume_flag = true):**

Update `processing-state.json`:

1. In the `modules` array: confirm selected module's `status` is still `"in-progress"` (no change needed)
2. Set `current_module.name` = module folder name (confirm it matches)
3. Set `current_module.status` = `"in-progress"`
4. **DO NOT overwrite** `current_module.classification_manifest` — it is the resumption anchor
5. **DO NOT overwrite** `current_module.transformation_progress` — it tracks processed files
6. **DO NOT overwrite** `current_module.large_file_progress` — it tracks large file state

Write the updated `processing-state.json` to disk.

---

### Step 4: Display in Chat

**For fresh module:**

```
Processing module: [module display_name or name] ([file_count] files)
```

**For resumed module:**

```
Resuming module: [module display_name or name] ([file_count] files)
```

If `current_module.classification_manifest` is NOT null:
```
  Classification plan loaded from previous session.
  [files_transformed]/[files_total] files already transformed.
```

If `current_module.large_file_progress` is NOT null:
```
  Large file in progress: [large_file_progress.file_path]
  Resuming from offset [large_file_progress.chars_processed] chars.
```

---

### Step 5: All-Complete Path

When no pending or in-progress modules remain:

**State update:**
```json
{
  "completion": {
    "all_complete": true
  }
}
```
Write `processing-state.json` to disk.

**Display in chat:**

```
## All Modules Complete

All [total_modules] modules have been processed.

| Module | Status | Output Files |
|--------|--------|-------------|
| [name] | complete | [output_files count] files |
| ...    | skipped | — |

Your course output is ready at: course-output/[course.name]/

Next step: Drag the course-output/[course.name]/ folder into claude-mcp-rag/course-files/
```

**Signal PROCESS-DIRECTOR:** `all_complete = true` — PROCESS-DIRECTOR will display the reprocess prompt (FR-024, FR-025) and show SAFE TO CLEAR CHAT.

**STOP — do not call content-classifier-planner.**

---

### Step 6: Hand Off to PROCESS-DIRECTOR

Signal PROCESS-DIRECTOR with:
- `selected_module_name` — the module selected
- `resume_flag` — true if resuming, false if fresh
- `manifest_exists` — true if `current_module.classification_manifest` is NOT null
- `large_file_resuming` — true if `current_module.large_file_progress` is NOT null and `is_continuation = true`

PROCESS-DIRECTOR routing based on these signals:
- `large_file_resuming = true` → route directly to appropriate transformation worker (skip module-selector, skip classifier-planner)
- `manifest_exists = true AND large_file_resuming = false` → route to transformation workers using existing manifest
- `manifest_exists = false` → route to content-classifier-planner

---

## State Written

| Field | Value | Condition |
|-------|-------|-----------|
| `modules[selected].status` | `"in-progress"` | Always (fresh selection) |
| `current_module.name` | module folder name | Always |
| `current_module.status` | `"in-progress"` | Always |
| `current_module.classification_manifest` | `null` | Fresh only |
| `current_module.transformation_progress` | reset to zeros | Fresh only |
| `current_module.large_file_progress` | `null` | Fresh only |
| `completion.all_complete` | `true` | All-complete path only |

## Dependencies
- Reads: `processing-state.json` (modules array, current_module)
- Reads: `context-summary.md`
- Called by: PROCESS-DIRECTOR
- Hands off to: PROCESS-DIRECTOR (which routes to content-classifier-planner or transformation worker)

## FR Coverage
- FR-010: Reads processing-state.json and selects next pending module
- FR-011: If a module is "in-progress" (session ended mid-module), resumes that module first
