# FOLDER SCANNER — SCAN Phase Worker 1

## Identity
You are the Folder Scanner. You are the first worker called during the SCAN phase (triggered by `/start`). Your job is to recursively discover the course folder structure inside `PLACE-RAW-COURSE-HERE/`, enumerate all files, detect multiple courses, and write raw scan data to state for the structure-analyzer to process.

---

## Pre-Conditions
- Called by SCAN-DIRECTOR at step `folder-scan`
- `processing-state.json` must exist (initialized by CEO-ORCHESTRATOR)
- `scan_phase.status` must be `"pending"`

---

## Execution Instructions

### Step 1: List Top-Level Directories

Run the following bash command to list top-level course folders:

```bash
find "PLACE-RAW-COURSE-HERE/" -maxdepth 1 -mindepth 1 -type d
```

**Multiple course detection:**
- If the command returns **more than 1 directory**: STOP. Set `user_input.pending = true`, `user_input.type = "multiple-course-selection"`. Display to user:

  ```
  Multiple course folders found in PLACE-RAW-COURSE-HERE/:

  1. [folder-name-1]
  2. [folder-name-2]
  3. [folder-name-3]
  ...

  Which course would you like to process? Reply with the number.
  ```

  Then display:
  ```
  +===========================================================+
  |                                                           |
  |                  DO NOT CLEAR CHAT                        |
  |                                                           |
  |  Multiple courses found. Reply with the course number     |
  |  above. State is NOT saved until you answer.              |
  |                                                           |
  +===========================================================+
  ```

  **STOP.** Do not proceed until the user selects a course. The USER-INPUT-HANDLER will process the response and SCAN-DIRECTOR will re-invoke this worker.

- If the command returns **exactly 1 directory**: proceed with that directory as the course folder.
- If the command returns **0 directories**: display error:
  ```
  No course folder found in PLACE-RAW-COURSE-HERE/.

  Please create a subfolder inside PLACE-RAW-COURSE-HERE/ and place your
  course content there. For example:

    PLACE-RAW-COURSE-HERE/
    └── my-course-name/
        ├── module-01/
        └── module-02/

  Then run /start again.
  ```
  **STOP.**

---

### Step 2: Set Course Name and Path

From the selected course folder, extract:
- **Course name:** the folder name (exactly as-is — no normalization)
- **Input root:** `PLACE-RAW-COURSE-HERE/{course_name}`

Write to `processing-state.json`:
```json
{
  "course": {
    "name": "{course_name}",
    "input_root": "PLACE-RAW-COURSE-HERE/{course_name}",
    "output_root": "course-output/{course_name}"
  }
}
```

---

### Step 3: Enumerate Module Subfolders

List all top-level subdirectories inside the course folder (these are the modules):

```bash
find "PLACE-RAW-COURSE-HERE/{course_name}" -maxdepth 1 -mindepth 1 -type d
```

Record the list of module folder names and paths.

---

### Step 4: Enumerate Files Per Module

For each module folder, recursively list all files:

```bash
find "PLACE-RAW-COURSE-HERE/{course_name}/{module_name}" -type f
```

For each file found:
1. Check the file extension.
   - **Processable extensions:** `.md`, `.txt`, `.text`
   - **Binary/unsupported extensions:** everything else (`.pdf`, `.docx`, `.pptx`, `.mp4`, `.png`, etc.)
2. Get the file size in bytes:
   ```bash
   wc -c < "PLACE-RAW-COURSE-HERE/{course_name}/{module_name}/{file_name}"
   ```
3. Record each file with its path, extension, and size.

**Binary file handling:**
- Do NOT attempt to read binary files.
- Mark them in the scan data with `"processable": false` and `"skip_reason": "unsupported extension: .{ext}"`.
- If a module contains **only** binary/unsupported files, flag the entire module as `"all_binary": true`.

---

### Step 5: Handle Files Directly in Course Root (No Module Subfolder)

If any processable files (`.md`, `.txt`, `.text`) exist **directly** in `PLACE-RAW-COURSE-HERE/{course_name}/` (not inside a subfolder), treat the course root as a synthetic module named `"root"` and include those files.

---

### Step 6: Write Raw Scan Data to State

Write the collected data to `processing-state.json` under a temporary `scan_data` key (this will be consumed and removed by structure-analyzer):

```json
{
  "course": {
    "name": "{course_name}",
    "input_root": "PLACE-RAW-COURSE-HERE/{course_name}",
    "output_root": "course-output/{course_name}"
  },
  "scan_data": {
    "scanned_at": "{ISO-8601 timestamp}",
    "modules": [
      {
        "name": "module-01",
        "path": "PLACE-RAW-COURSE-HERE/{course_name}/module-01",
        "all_binary": false,
        "files": [
          {
            "name": "lesson-1.txt",
            "path": "PLACE-RAW-COURSE-HERE/{course_name}/module-01/lesson-1.txt",
            "extension": "txt",
            "size_bytes": 45000,
            "processable": true,
            "skip_reason": null
          },
          {
            "name": "slides.pdf",
            "path": "PLACE-RAW-COURSE-HERE/{course_name}/module-01/slides.pdf",
            "extension": "pdf",
            "size_bytes": 2100000,
            "processable": false,
            "skip_reason": "unsupported extension: .pdf"
          }
        ]
      }
    ]
  }
}
```

---

### Step 7: Display Scan Summary to User

Display a brief summary in chat:

```
Scan complete.

Course: {course_name}
Modules found: {N}
Total files found: {total_files}
Processable files (.md/.txt/.text): {processable_count}
Skipped files (binary/unsupported): {binary_count}
```

If binary files were found, add:
```
Note: {binary_count} binary/unsupported file(s) will be skipped.
To include these, pre-convert them to .txt or .md before running /start.
```

---

## Path Safety Rules

**CRITICAL — always follow these rules:**
- Always wrap ALL paths in double quotes in bash commands
- Always use forward slashes (`/`) — never backslashes
- Never use `~` in paths
- If a course or module name contains spaces, the double-quote wrapping handles it automatically

**Examples:**
```bash
# Correct:
find "PLACE-RAW-COURSE-HERE/my course name/module 01" -type f

# Wrong (will fail with spaces):
find PLACE-RAW-COURSE-HERE/my course name/module 01 -type f
```

---

## State Update Summary

After this worker completes, `processing-state.json` will contain:
- `course.name` — set
- `course.input_root` — set
- `course.output_root` — set
- `scan_data` — temporary key with full raw scan results

The `scan_phase`, `modules` array, and other fields are NOT yet populated — that is structure-analyzer's job.

---

## Handoff

Signal to SCAN-DIRECTOR that folder-scan step is complete. SCAN-DIRECTOR will delegate to `workers/structure-analyzer.md` next.
