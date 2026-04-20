const express = require('express');
const router = express.Router();
const db = require('../db/database');

function safeJson(value, fallback) {
  if (value == null) return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

router.get('/roadmap', (req, res) => {
  try {
    const modules = db.prepare(`
      SELECT id, number, name, short, category, core_books, status
      FROM modules
      ORDER BY number ASC
    `).all();

    const topicsByModule = db.prepare(`
      SELECT module_id, key, name, source, importance, status
      FROM topics
      ORDER BY id ASC
    `).all().reduce((acc, t) => {
      if (!acc[t.module_id]) acc[t.module_id] = [];
      acc[t.module_id].push({
        key: t.key,
        name: t.name,
        source: t.source,
        importance: t.importance,
        status: t.status || 'not_started',
      });
      return acc;
    }, {});

    const mapped = modules.map(m => {
      const topics = topicsByModule[m.id] || [];
      const totalTopics = topics.length;
      const completedCount = topics.filter(t => t.status === 'completed').length;
      const inProgressCount = topics.filter(t => t.status === 'in_progress').length;
      const notStartedCount = totalTopics - completedCount - inProgressCount;
      const progress = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

      return {
        id: m.id,
        number: m.number,
        name: m.name,
        short: m.short,
        category: m.category,
        status: m.status || 'not_started',
        coreBooks: safeJson(m.core_books, []),
        topics,
        totalTopics,
        completedCount,
        inProgressCount,
        notStartedCount,
        progress,
      };
    });

    const totalModules = mapped.length;
    const totalTopics = mapped.reduce((s, m) => s + m.totalTopics, 0);
    const completedTopics = mapped.reduce((s, m) => s + m.completedCount, 0);
    const inProgressTopics = mapped.reduce((s, m) => s + m.inProgressCount, 0);
    const completedModules = mapped.filter(m => m.status === 'completed').length;
    const overallProgress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    res.json({
      totalModules,
      completedModules,
      totalTopics,
      completedTopics,
      inProgressTopics,
      overallProgress,
      studyApproach: [
        'Start with high-weight modules; finish easy wins first to build momentum.',
        'Do topics in small batches (45–60 min) and quiz immediately after.',
        'Track weak areas and revise them on alternate days.',
        'Keep one full revision cycle before exam week.',
      ],
      mcqTips: [
        'Eliminate options first, then decide.',
        'Watch for units, sign conventions, and wording traps.',
        'If unsure, mark and move; return at the end.',
        'After every quiz, review mistakes and extract a 1–2 line note.',
      ],
      modules: mapped,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load roadmap' });
  }
});

router.post('/update-module', (req, res) => {
  try {
    const moduleId = req.body?.moduleId != null ? String(req.body.moduleId) : '';
    const status = req.body?.status != null ? String(req.body.status) : '';
    if (!moduleId) return res.status(400).json({ error: 'moduleId is required' });
    if (!['not_started', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    db.prepare('UPDATE modules SET status = ? WHERE id = ?').run(status, moduleId);

    if (status === 'completed') {
      db.prepare(`UPDATE topics SET status = 'completed' WHERE module_id = ?`).run(moduleId);
    } else if (status === 'not_started') {
      db.prepare(`UPDATE topics SET status = 'not_started' WHERE module_id = ?`).run(moduleId);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update module' });
  }
});

router.post('/topic-status', (req, res) => {
  try {
    const topicKey = req.body?.topicKey != null ? String(req.body.topicKey) : '';
    const status = req.body?.status != null ? String(req.body.status) : '';
    if (!topicKey) return res.status(400).json({ error: 'topicKey is required' });
    if (!['not_started', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    db.prepare('UPDATE topics SET status = ? WHERE key = ?').run(status, topicKey);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update topic' });
  }
});

module.exports = router;
