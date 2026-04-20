const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const db = require('../db/database');

const UPLOADS_DIR = path.join(__dirname, '..', 'data', 'uploads');

function moduleLabel(m) {
  if (!m) return 'General';
  const n = m.number != null ? `Module ${m.number}` : 'Module';
  return m.name ? `${n}: ${m.name}` : n;
}

router.get('/modules', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, number, name, short
      FROM modules
      ORDER BY number ASC
    `).all();

    const modules = rows.map(m => ({
      id: m.id,
      label: moduleLabel(m),
      short: m.short || m.id,
    }));

    res.json(modules);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load modules' });
  }
});

router.get('/groups', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, original_name, size, module_id
      FROM pdfs
      WHERE COALESCE(is_merged, 0) = 0 AND COALESCE(module_id, '') != ''
      ORDER BY created_at DESC, id DESC
    `).all();

    const modules = db.prepare(`SELECT id, number, name FROM modules`).all()
      .reduce((acc, m) => { acc[m.id] = m; return acc; }, {});

    const groups = {};
    for (const r of rows) {
      if (!groups[r.module_id]) groups[r.module_id] = [];
      groups[r.module_id].push(r);
    }

    const mergeableGroups = Object.entries(groups)
      .filter(([, pdfs]) => pdfs.length >= 2)
      .map(([moduleId, pdfs]) => {
        const mod = modules[moduleId];
        return {
          moduleId,
          moduleName: mod ? moduleLabel(mod) : moduleId,
          totalSize: pdfs.reduce((s, p) => s + (p.size || 0), 0),
          pdfs: pdfs.map(p => ({ id: p.id, name: p.original_name, size: p.size || 0 })),
        };
      })
      .sort((a, b) => b.pdfs.length - a.pdfs.length);

    res.json({ mergeableGroups, mergedPdfs: [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load merge groups' });
  }
});

router.post('/retag', (req, res) => {
  try {
    const pdfId = Number(req.body?.pdfId);
    const moduleId = req.body?.moduleId != null ? String(req.body.moduleId) : '';
    if (!Number.isFinite(pdfId)) return res.status(400).json({ error: 'pdfId is required' });
    if (!moduleId) return res.status(400).json({ error: 'moduleId is required' });
    db.prepare('UPDATE pdfs SET module_id = ? WHERE id = ?').run(moduleId, pdfId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retag' });
  }
});

router.post('/progress', (req, res) => {
  try {
    const pdfId = Number(req.body?.pdfId);
    const progress = Number(req.body?.progress);
    if (!Number.isFinite(pdfId)) return res.status(400).json({ error: 'pdfId is required' });
    const p = Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : 0;
    db.prepare('UPDATE pdfs SET reading_progress = ? WHERE id = ?').run(p, pdfId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

router.post('/combine', async (req, res) => {
  try {
    const moduleId = req.body?.moduleId != null ? String(req.body.moduleId) : '';
    if (!moduleId) return res.status(400).json({ error: 'moduleId is required' });

    const pdfs = db.prepare(`
      SELECT id, original_name, filename, filepath, size
      FROM pdfs
      WHERE COALESCE(is_merged, 0) = 0 AND module_id = ?
      ORDER BY created_at ASC, id ASC
    `).all(moduleId);

    if (pdfs.length < 2) return res.json({ success: false, error: 'Need 2+ PDFs in the same module to combine.' });

    const merged = await PDFDocument.create();
    let totalPages = 0;

    for (const p of pdfs) {
      const fullPath = p.filepath || path.join(UPLOADS_DIR, p.filename);
      const bytes = fs.readFileSync(fullPath);
      const src = await PDFDocument.load(bytes);
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach(pg => merged.addPage(pg));
      totalPages += src.getPageCount();
    }

    const mergedBytes = await merged.save();
    const outFilename = `${Date.now()}-combined-${moduleId}.pdf`;
    const outPath = path.join(UPLOADS_DIR, outFilename);
    fs.writeFileSync(outPath, mergedBytes);

    const sourceNames = pdfs.map(p => p.original_name);
    const totalSize = mergedBytes.length;

    const info = db.prepare(`
      INSERT INTO pdfs (original_name, filename, filepath, size, subject, module_id, is_merged, source_count, source_names, total_pages, reading_progress)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 0)
    `).run(
      `${moduleId} - Combined`,
      outFilename,
      outPath,
      totalSize,
      moduleId,
      moduleId,
      pdfs.length,
      JSON.stringify(sourceNames),
      totalPages
    );

    for (const p of pdfs) {
      try { if (p.filepath) fs.unlinkSync(p.filepath); } catch {}
      try { if (p.filename && !p.filepath) fs.unlinkSync(path.join(UPLOADS_DIR, p.filename)); } catch {}
      db.prepare('DELETE FROM pdfs WHERE id = ?').run(p.id);
    }

    res.json({ success: true, mergedId: info.lastInsertRowid, originalCount: pdfs.length, totalPages });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to combine PDFs' });
  }
});

module.exports = router;
