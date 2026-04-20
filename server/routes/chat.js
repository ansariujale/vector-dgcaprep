const express = require('express');
const router = express.Router();
const db = require('../db/database');

function getSessionId(value) {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

function safeString(value, maxLen) {
  if (value == null) return '';
  const s = String(value);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

router.post('/', (req, res) => {
  try {
    const message = safeString(req.body?.message, 4000).trim();
    if (!message) return res.status(400).json({ error: 'Message is required' });

    const sessionId = getSessionId(req.body?.sessionId) || (globalThis.crypto?.randomUUID?.() || String(Date.now()));
    const moduleId = getSessionId(req.body?.moduleId);

    db.prepare(`
      INSERT INTO chat_messages (session_id, role, content, module_id, references_json)
      VALUES (?, 'user', ?, ?, ?)
    `).run(sessionId, message, moduleId, null);

    const reply = moduleId
      ? `I can answer from your indexed books for module "${moduleId}". RAG is not enabled on this server yet.`
      : 'I can answer from your indexed books. RAG is not enabled on this server yet.';

    db.prepare(`
      INSERT INTO chat_messages (session_id, role, content, module_id, references_json)
      VALUES (?, 'assistant', ?, ?, ?)
    `).run(sessionId, reply, moduleId, null);

    res.json({ sessionId, reply, references: '' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send message' });
  }
});

router.get('/history/:sessionId', (req, res) => {
  try {
    const sessionId = getSessionId(req.params?.sessionId);
    if (!sessionId) return res.json([]);

    const rows = db.prepare(`
      SELECT id, session_id, role, content, module_id, references_json, created_at
      FROM chat_messages
      WHERE session_id = ?
      ORDER BY id ASC
    `).all(sessionId);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load history' });
  }
});

router.delete('/history/:sessionId', (req, res) => {
  try {
    const sessionId = getSessionId(req.params?.sessionId);
    if (!sessionId) return res.json({ ok: true });
    db.prepare('DELETE FROM chat_messages WHERE session_id = ?').run(sessionId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear history' });
  }
});

module.exports = router;
