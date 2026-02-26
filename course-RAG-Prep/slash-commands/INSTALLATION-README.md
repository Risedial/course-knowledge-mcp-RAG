# Installing the Slash Commands — Windows 11

These instructions install the `/start` and `/orchestrate` commands into Claude Code so they are available in every chat session.

## Prerequisites

- Claude Code CLI installed and working (`claude` command available in terminal)
- Git Bash (or any bash terminal — PowerShell works too with adjusted paths)
- Windows 11

## Where Slash Commands Live

Claude Code reads custom slash commands from:
```
C:\Users\{YourUsername}\.claude\commands\
```

Each `.md` file in that folder becomes a slash command. The file name becomes the command name:
- `start.md` → `/start`
- `orchestrate.md` → `/orchestrate`

## Installation Steps

### Step 1: Open a terminal

Open Git Bash (or PowerShell). You can right-click on your Desktop or a folder and choose "Git Bash Here".

### Step 2: Create the commands directory (if it doesn't exist)

```bash
mkdir -p "$USERPROFILE/.claude/commands"
```

In PowerShell:
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\commands"
```

### Step 3: Copy the command files

Replace `{SYSTEM-FOLDER}` with the actual path to the `course-rag-system` folder:

```bash
cp "{SYSTEM-FOLDER}/slash-commands/start.md" "$USERPROFILE/.claude/commands/start.md"
cp "{SYSTEM-FOLDER}/slash-commands/orchestrate.md" "$USERPROFILE/.claude/commands/orchestrate.md"
```

**Example** (if your system is in `C:\Users\Alex\Documents\course-rag-system\`):
```bash
cp "C:/Users/Alex/Documents/course-rag-system/slash-commands/start.md" "$USERPROFILE/.claude/commands/start.md"
cp "C:/Users/Alex/Documents/course-rag-system/slash-commands/orchestrate.md" "$USERPROFILE/.claude/commands/orchestrate.md"
```

In PowerShell:
```powershell
Copy-Item "C:\Users\Alex\Documents\course-rag-system\slash-commands\start.md" "$env:USERPROFILE\.claude\commands\start.md"
Copy-Item "C:\Users\Alex\Documents\course-rag-system\slash-commands\orchestrate.md" "$env:USERPROFILE\.claude\commands\orchestrate.md"
```

### Step 4: Verify installation

```bash
ls "$USERPROFILE/.claude/commands/"
```

You should see:
```
orchestrate.md
start.md
```

### Step 5: Test the commands

Open Claude Code in your working directory (the folder where your course content is). Type `/start` — you should see it appear as a command suggestion. If it does, installation is complete.

## Setting Up Your Working Directory

Before running `/start`, your working directory needs two things:

1. **The orchestration system files** — the contents of this `course-rag-system/` folder copied into your working directory root. The key files Claude needs to find are:
   - `CEO-ORCHESTRATOR.md` (root)
   - `directors/` folder
   - `workers/` folder
   - `handlers/` folder

2. **Your course content** — drop your course folder inside a folder named exactly `PLACE-RAW-COURSE-HERE`:
   ```
   PLACE-RAW-COURSE-HERE/
   └── your-course-name/
       ├── module-01/
       │   ├── lesson-1.txt
       │   └── notes.md
       └── module-02/
           └── transcript.txt
   ```

## Recommended Folder Structure

```
(Your working directory — open Claude Code here)
├── CEO-ORCHESTRATOR.md
├── directors/
│   ├── SCAN-DIRECTOR.md
│   └── PROCESS-DIRECTOR.md
├── workers/
│   └── (all 9 worker files)
├── handlers/
│   ├── USER-INPUT-HANDLER.md
│   └── STATE-VALIDATOR.md
├── PLACE-RAW-COURSE-HERE/
│   └── (drop your course folder here)
└── course-output/             ← created automatically by /start
```

## Troubleshooting

**`/start` doesn't appear as a command suggestion**
- Verify the files are in `C:\Users\{YourUsername}\.claude\commands\` (not a subfolder)
- Restart Claude Code

**"CEO-ORCHESTRATOR.md not found" error**
- Make sure you opened Claude Code from your working directory (where CEO-ORCHESTRATOR.md lives)
- Check with: `ls CEO-ORCHESTRATOR.md` in the Claude Code bash tool

**Commands installed but doing nothing unusual**
- That's normal — the commands are instructions for Claude, not executable scripts
- They work by telling Claude what to read and do when you type `/start` or `/orchestrate`

## Uninstalling

To remove the commands:
```bash
rm "$USERPROFILE/.claude/commands/start.md"
rm "$USERPROFILE/.claude/commands/orchestrate.md"
```
