# Study Materials Folder

Drop your study material files (`.md` or `.txt`) in this folder. The seed script will import them into the database.

## File Format

Each file should start with YAML-style frontmatter for metadata, followed by the content:

```markdown
---
module: mod3
title: Ohm's Law & DC Circuits
type: notes
author: Your Name
---

Your actual study content goes here...

## Key Points

- Point 1
- Point 2

**Bold for key terms**
```

## Required Fields
- **module**: Module ID (mod3, mod4, mod5, mod6, mod7, mod8, mod9, mod10, mod11, mod12, mod13, mod14, mod15, mod16, mod17)
- **title**: Title of the material

## Optional Fields
- **type**: `notes` (default) / `summary` / `syllabus` / `cheatsheet`
- **author**: Author name (optional)

## How to Import

### Option 1: Command line (one-time)
```bash
cd server
npm run seed-materials
```

### Option 2: API endpoint (from the app)
```bash
curl -X POST http://localhost:5001/api/study-materials/import-folder
```

## File Naming Convention

Use any filename with `.md` or `.txt` extension. The filename is not used — the title comes from the frontmatter.

Examples:
- `mod3-ohms-law.md`
- `mod6-corrosion-types.md`
- `mod9-human-factors-summary.txt`
