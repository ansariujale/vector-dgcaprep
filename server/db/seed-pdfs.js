// Seed PDFs from local files + URL manifest — no frontend needed
const fs = require('fs');
const path = require('path');
const db = require('./database');

const SEED_DIR = path.join(__dirname, '..', 'data', 'seed', 'pdfs');
const UPLOADS_DIR = path.join(__dirname, '..', 'data', 'uploads');
const MANIFEST_PATH = path.join(SEED_DIR, 'manifest.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Detect module from filename — looks for mod3, m6, module-7, etc.
function detectModule(filename) {
  const name = filename.toLowerCase();
  const match = name.match(/\b(?:mod|m|module[-_\s]?)(\d{1,2}[a-z]?)\b/i);
  if (match) {
    const n = match[1].toLowerCase();
    const valid = ['3','4','5','6','7','8','9','10','11','11a','12','13','14','15','16','17'];
    if (valid.includes(n)) return `mod${n}`;
  }
  return null;
}

// Get page count from PDF
async function getPageCount(filepath) {
  try {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(fs.readFileSync(filepath));
    return data.numpages || 0;
  } catch { return 0; }
}

// Clean title from filename
function cleanTitle(filename) {
  return filename
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/^(mod|m|module)\s*\d+[a-z]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim() || 'PDF Document';
}

// Import a local PDF file — copies to uploads, adds DB entries
async function importLocal(filename) {
  const sourcePath = path.join(SEED_DIR, filename);
  const stats = fs.statSync(sourcePath);

  // Check if already imported by filename
  const existing = db.prepare('SELECT id FROM pdfs WHERE original_name = ? AND size = ?').get(filename, stats.size);
  if (existing) {
    return { skipped: true, reason: 'already imported' };
  }

  const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}.pdf`;
  const destPath = path.join(UPLOADS_DIR, uniqueName);
  fs.copyFileSync(sourcePath, destPath);

  const moduleId = detectModule(filename);
  const totalPages = await getPageCount(destPath);

  const result = db.prepare(`
    INSERT INTO pdfs (original_name, filename, filepath, size, subject, module_id, total_pages)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(filename, uniqueName, destPath, stats.size, moduleId || 'General', moduleId || null, totalPages);

  const pdfId = result.lastInsertRowid;
  const title = cleanTitle(filename);
  const cardContent = `📄 **${title}**\n\n*${totalPages} pages · Local PDF*\n\nTap "Open" to read.`;

  db.prepare(`
    INSERT INTO content (title, subject, content, notes, source, pdf_id)
    VALUES (?, ?, ?, ?, 'external-pdf', ?)
  `).run(title, moduleId || 'General', cardContent, cardContent, pdfId);

  return { imported: true, pdfId, title, pages: totalPages, module: moduleId };
}

// Download + import from URL
async function importUrl(entry) {
  if (entry._comment) return { skipped: true, reason: 'comment entry' };
  if (!entry.url) return { skipped: true, reason: 'no url' };

  const existing = db.prepare('SELECT id FROM pdfs WHERE source_url = ?').get(entry.url);
  if (existing) return { skipped: true, reason: 'already imported' };

  const res = await fetch(entry.url, { headers: { 'User-Agent': 'Mozilla/5.0 StudyHub Bot' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const buffer = Buffer.from(await res.arrayBuffer());
  const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}.pdf`;
  const destPath = path.join(UPLOADS_DIR, uniqueName);
  fs.writeFileSync(destPath, buffer);

  const filename = entry.title ? `${entry.title}.pdf` : (new URL(entry.url).pathname.split('/').pop() || 'download.pdf');
  const moduleId = entry.module || detectModule(filename);
  const totalPages = await getPageCount(destPath);

  const result = db.prepare(`
    INSERT INTO pdfs (original_name, filename, filepath, size, subject, module_id, source_url, total_pages)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(filename, uniqueName, destPath, buffer.length, moduleId || 'General', moduleId || null, entry.url, totalPages);

  const pdfId = result.lastInsertRowid;
  const title = entry.title || cleanTitle(filename);
  const cardContent = `📄 **${title}**\n\n*${totalPages} pages · Downloaded from URL*\n\nTap "Open" to read.`;

  db.prepare(`
    INSERT INTO content (title, subject, content, notes, source, pdf_id)
    VALUES (?, ?, ?, ?, 'external-pdf', ?)
  `).run(title, moduleId || 'General', cardContent, cardContent, pdfId);

  return { imported: true, pdfId, title, pages: totalPages, module: moduleId, url: entry.url };
}

async function main() {
  console.log(`Seeding PDFs from: ${SEED_DIR}\n`);

  let imported = 0, skipped = 0;
  const errors = [];

  // Method A: Local PDFs
  const pdfFiles = fs.existsSync(SEED_DIR)
    ? fs.readdirSync(SEED_DIR).filter(f => f.toLowerCase().endsWith('.pdf'))
    : [];

  console.log(`--- Local PDFs (${pdfFiles.length} files) ---`);
  for (const filename of pdfFiles) {
    try {
      const r = await importLocal(filename);
      if (r.imported) {
        console.log(`  ✓ ${filename} → ${r.title} (${r.pages} pages${r.module ? ', ' + r.module : ''})`);
        imported++;
      } else {
        console.log(`  · ${filename} (${r.reason})`);
        skipped++;
      }
    } catch (err) {
      console.log(`  ✗ ${filename}: ${err.message}`);
      errors.push({ file: filename, error: err.message });
    }
  }

  // Method B: URL manifest
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
      console.log(`\n--- URL Manifest (${manifest.length} entries) ---`);
      for (const entry of manifest) {
        try {
          const r = await importUrl(entry);
          if (r.imported) {
            console.log(`  ✓ ${r.url} → ${r.title} (${r.pages} pages${r.module ? ', ' + r.module : ''})`);
            imported++;
          } else {
            console.log(`  · ${entry.url || '(comment)'} (${r.reason})`);
            skipped++;
          }
        } catch (err) {
          console.log(`  ✗ ${entry.url}: ${err.message}`);
          errors.push({ url: entry.url, error: err.message });
        }
      }
    } catch (err) {
      console.log(`  ✗ Could not parse manifest.json: ${err.message}`);
    }
  }

  console.log(`\nDone: ${imported} imported, ${skipped} skipped, ${errors.length} errors`);
  return { imported, skipped, errors };
}

// If run directly
if (require.main === module) {
  main().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { seedPdfs: main };
