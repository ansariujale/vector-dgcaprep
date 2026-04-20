// Seed study materials from markdown files in data/seed/study-materials/
const fs = require('fs');
const path = require('path');
const db = require('./database');

const MATERIALS_DIR = path.join(__dirname, '..', 'data', 'seed', 'study-materials');

// Parse YAML-style frontmatter (between --- lines)
function parseFrontmatter(text) {
  const match = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) return { meta: {}, content: text };

  const meta = {};
  match[1].split('\n').forEach(line => {
    const m = line.match(/^(\w+):\s*(.+?)\s*$/);
    if (m) meta[m[1]] = m[2];
  });

  return { meta, content: match[2].trim() };
}

function seedMaterials() {
  if (!fs.existsSync(MATERIALS_DIR)) {
    console.log('No materials folder:', MATERIALS_DIR);
    return { imported: 0, skipped: 0, errors: [] };
  }

  const files = fs.readdirSync(MATERIALS_DIR)
    .filter(f => f.endsWith('.md') || f.endsWith('.txt'))
    .filter(f => f.toLowerCase() !== 'readme.md');

  let imported = 0;
  let skipped = 0;
  const errors = [];

  const insertStmt = db.prepare(`
    INSERT INTO study_materials (module_id, title, type, content, source, author)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const checkStmt = db.prepare(
    'SELECT id FROM study_materials WHERE title = ? AND module_id = ?'
  );

  for (const filename of files) {
    try {
      const filePath = path.join(MATERIALS_DIR, filename);
      const raw = fs.readFileSync(filePath, 'utf8');
      const { meta, content } = parseFrontmatter(raw);

      if (!meta.module || !meta.title) {
        errors.push(`${filename}: missing 'module' or 'title' in frontmatter`);
        skipped++;
        continue;
      }

      if (!content || content.trim().length < 20) {
        errors.push(`${filename}: content too short`);
        skipped++;
        continue;
      }

      // Skip if same title + module already exists
      const existing = checkStmt.get(meta.title, meta.module);
      if (existing) {
        console.log(`  skip: "${meta.title}" already exists`);
        skipped++;
        continue;
      }

      insertStmt.run(
        meta.module,
        meta.title,
        meta.type || 'notes',
        content,
        `file: ${filename}`,
        meta.author || ''
      );
      console.log(`  imported: ${meta.title} (${meta.module}) — ${content.length} chars`);
      imported++;
    } catch (err) {
      errors.push(`${filename}: ${err.message}`);
    }
  }

  return { imported, skipped, errors, total: files.length };
}

// If run directly
if (require.main === module) {
  console.log(`Reading from: ${MATERIALS_DIR}\n`);
  const result = seedMaterials();
  console.log(`\nImported: ${result.imported}`);
  console.log(`Skipped: ${result.skipped}`);
  console.log(`Total files: ${result.total}`);
  if (result.errors.length > 0) {
    console.log('\nErrors:');
    result.errors.forEach(e => console.log(`  ${e}`));
  }
  process.exit(0);
}

module.exports = { seedMaterials };
