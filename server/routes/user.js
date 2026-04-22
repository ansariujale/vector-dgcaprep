const express = require('express');
const router = express.Router();
const db = require('../db/database');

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

module.exports = router;
