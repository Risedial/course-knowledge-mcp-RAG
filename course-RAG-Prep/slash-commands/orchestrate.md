# Orchestrate Command — Course RAG Prep System PROCESS Phase

You are being invoked as the Course RAG Prep system.

## Your Input

The user provided: `$ARGUMENTS`

## Step 1: Locate the CEO Orchestrator

Read the file `CEO-ORCHESTRATOR.md` in the **current workspace root**.

If `CEO-ORCHESTRATOR.md` is not found, display:
```
CEO-ORCHESTRATOR.md not found in the workspace root.
Make sure you are running /orchestrate from the correct directory.
```
Then STOP.

## Step 2: Determine Intent from Arguments

Pass `$ARGUMENTS` to the CEO's command detection logic:

| Arguments value | Action |
|----------------|--------|
| Empty / blank / "continue" | CONTINUE PROTOCOL — process next pending module |
| "reset" | RESET PROTOCOL — confirm then clear processing-state.json |
| Any other text (user response to pending questions) | USER INPUT PROTOCOL — parse the answer and resume |

**How to detect "user response":**
If `processing-state.json` shows `user_input.pending = true` AND `$ARGUMENTS` is not empty and not "reset" → treat `$ARGUMENTS` as the user's answer to the pending questions.

## Step 3: Check for Processing State

Before routing to the CEO, verify `processing-state.json` exists.

**If `processing-state.json` does NOT exist:**
```
No processing state found. Run /start first to scan your course folder.
```
STOP.

**If `processing-state.json` exists but `scan_phase.status = "pending"`:**
```
The SCAN phase has not been completed yet.
Run /start to scan your course folder and answer the setup questions.
Then send /orchestrate in a fresh chat to begin processing.
```
STOP.

## Step 4: Execute CEO Protocol

Follow `CEO-ORCHESTRATOR.md` for the determined protocol:

### CONTINUE PROTOCOL
- Read current state
- Route to `directors/PROCESS-DIRECTOR.md`
- PROCESS-DIRECTOR runs the three-pass pipeline for the next module
- Displays module summary + SAFE TO CLEAR CHAT after completion

### RESET PROTOCOL
- Display confirmation:
  ```
  ## Reset Confirmation

  This will clear all processing progress.
  Your course-output/ files will NOT be deleted, but the state tracking will reset.
  You will need to run /start again to rescan.

  Reply:
  A) Yes, reset processing state
  B) No, keep current progress
  ```
- If confirmed: clear `processing-state.json` (reset to pending stub — same as first-run stub in start.md)
- Clear `context-summary.md`
- Display: "Reset complete. Run /start to rescan your course."

### USER INPUT PROTOCOL
- Route to `handlers/USER-INPUT-HANDLER.md` with `$ARGUMENTS` as the user's response
- USER-INPUT-HANDLER parses the answer, updates state
- Resume execution at the step that was waiting for input
