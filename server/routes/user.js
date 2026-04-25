const express = require('express');
const router = express.Router();
const db = require('../db/database');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

let collegesCache = { mtimeMs: 0, colleges: [] };

function getCollegesXlsxPath() {
  const candidates = [
    path.join(__dirname, '..', 'data', 'all_colleges.xlsx')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }
  return candidates[0];
}

function loadCollegesFromXlsx(filePath) {
  const wb = XLSX.readFile(filePath, { cellDates: false });
  const first = wb.SheetNames?.[0];
  if (!first) return [];
  const sheet = wb.Sheets[first];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, raw: true });
  const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

  let headerRowIndex = -1;
  let nameColIndex = 0;

  const pickNameIndexFromRow = (row) => {
    const labels = row.map(norm).map(s => s.toLowerCase());
    const preferred = ['name', 'college name', 'college'];
    for (const key of preferred) {
      const idx = labels.indexOf(key);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const idx = pickNameIndexFromRow(row);
    if (idx >= 0) {
      headerRowIndex = i;
      nameColIndex = idx;
      break;
    }
  }

  const out = new Set();
  const start = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;

  for (let i = start; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const cell = row[nameColIndex];
    const s = norm(cell);
    if (!s) continue;
    if (/^(name|college|college name)$/i.test(s)) continue;
    out.add(s);
  }

  return Array.from(out).sort((a, b) => a.localeCompare(b));
}

function parseCardId(value) {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

router.get('/data', (req, res) => {
  try {
    const saved = db.prepare('SELECT card_id FROM user_saves ORDER BY datetime(created_at) DESC, id DESC').all().map(r => r.card_id);
    const liked = db.prepare('SELECT card_id FROM user_likes ORDER BY datetime(created_at) DESC, id DESC').all().map(r => r.card_id);
    res.json({ saved, liked });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load user data' });
  }
});

router.post('/like', (req, res) => {
  try {
    const cardId = parseCardId(req.body?.cardId);
    if (!cardId) return res.json({ liked: false });

    const exists = db.prepare('SELECT 1 FROM user_likes WHERE card_id = ?').get(cardId);
    if (exists) {
      db.prepare('DELETE FROM user_likes WHERE card_id = ?').run(cardId);
      return res.json({ liked: false });
    }
    db.prepare('INSERT OR IGNORE INTO user_likes (card_id) VALUES (?)').run(cardId);
    res.json({ liked: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update like' });
  }
});

router.post('/save', (req, res) => {
  try {
    const cardId = parseCardId(req.body?.cardId);
    if (!cardId) return res.json({ saved: false });

    const exists = db.prepare('SELECT 1 FROM user_saves WHERE card_id = ?').get(cardId);
    if (exists) {
      db.prepare('DELETE FROM user_saves WHERE card_id = ?').run(cardId);
      return res.json({ saved: false });
    }
    db.prepare('INSERT OR IGNORE INTO user_saves (card_id) VALUES (?)').run(cardId);
    res.json({ saved: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update save' });
  }
});

router.get('/saved', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT c.id, c.title, c.subject, c.content, c.notes, c.source, c.pdf_id, c.created_at, c.updated_at
      FROM user_saves s
      JOIN content c ON c.id = s.card_id
      WHERE c.deleted_at IS NULL
      ORDER BY datetime(s.created_at) DESC, s.id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load saved cards' });
  }
});

router.get('/liked', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT c.id, c.title, c.subject, c.content, c.notes, c.source, c.pdf_id, c.created_at, c.updated_at
      FROM user_likes l
      JOIN content c ON c.id = l.card_id
      WHERE c.deleted_at IS NULL
      ORDER BY datetime(l.created_at) DESC, l.id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load liked cards' });
  }
});

router.get('/activity', (req, res) => {
  try {
    const likes = db.prepare(`
      SELECT l.created_at AS date,
        c.id AS card_id, c.title AS card_title, c.subject AS card_subject, c.content AS card_content, c.notes AS card_notes
      FROM user_likes l
      LEFT JOIN content c ON c.id = l.card_id
      ORDER BY datetime(l.created_at) DESC
      LIMIT 200
    `).all().map(r => ({
      type: 'like',
      date: r.date,
      card: r.card_id == null ? null : {
        id: r.card_id,
        title: r.card_title,
        subject: r.card_subject,
        content: r.card_content,
        notes: r.card_notes,
      },
    }));

    const saves = db.prepare(`
      SELECT s.created_at AS date,
        c.id AS card_id, c.title AS card_title, c.subject AS card_subject, c.content AS card_content, c.notes AS card_notes
      FROM user_saves s
      LEFT JOIN content c ON c.id = s.card_id
      ORDER BY datetime(s.created_at) DESC
      LIMIT 200
    `).all().map(r => ({
      type: 'save',
      date: r.date,
      card: r.card_id == null ? null : {
        id: r.card_id,
        title: r.card_title,
        subject: r.card_subject,
        content: r.card_content,
        notes: r.card_notes,
      },
    }));

    const combined = [...likes, ...saves]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 200);

    res.json(combined);
  } catch (err) {
    console.error('GET /api/user/activity failed:', err?.message || err);
    res.status(500).json({ error: 'Failed to load activity' });
  }
});

router.get('/colleges', (req, res) => {
  const filePath = getCollegesXlsxPath();
  try {
    const stat = fs.statSync(filePath);
    if (collegesCache.mtimeMs !== stat.mtimeMs) {
      collegesCache = { mtimeMs: stat.mtimeMs, colleges: loadCollegesFromXlsx(filePath) };
    }
    res.json({ colleges: collegesCache.colleges });
  } catch (err) {
    res.status(500).json({
      colleges: [],
      error: `Failed to load colleges list. Put your Excel file at "${filePath}" or set COLLEGES_XLSX_PATH.`,
    });
  }
});

module.exports = router;
