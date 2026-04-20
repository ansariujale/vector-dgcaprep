# PDF Seed Folder

Two ways to bulk-import PDFs into your Feed from the backend — no frontend needed.

## Method A: Drop PDFs in this folder

Drop any `.pdf` files directly here. Use a naming convention to auto-tag them with a module:

| Filename pattern | Module tagged as |
|------------------|------------------|
| `mod3-anything.pdf` | M3: Electrical |
| `m6_anything.pdf` | M6: Materials |
| `module-7-xxx.pdf` | M7: Maintenance |
| `notes-ohms-law.pdf` | General (no module) |

Then run:
```bash
cd server
npm run seed-pdfs
```

## Method B: List URLs in manifest.json

Edit `manifest.json` in this folder with an array of PDFs to download:

```json
[
  {
    "url": "https://example.com/notes/mod3-electrical.pdf",
    "module": "mod3",
    "title": "Electrical Fundamentals Notes"
  },
  {
    "url": "https://example.com/notes/corrosion.pdf",
    "module": "mod6"
  }
]
```

Then run `npm run seed-pdfs` — it downloads each URL and adds them to your Feed.

## What happens on import

Each PDF:
1. Copied to `server/data/uploads/`
2. Added to `pdfs` table (with page count, module tag)
3. A card is created in your Feed (`content` table) with:
   - Red PDF icon avatar
   - Filename as title
   - "Open" button linked to the PDF

## Supported module IDs
`mod3, mod4, mod5, mod6, mod7, mod8, mod9, mod10, mod11, mod12, mod13, mod14, mod15, mod16, mod17`

## Duplicate prevention
Running `npm run seed-pdfs` multiple times is safe — it checks by filename/URL and skips existing entries.
