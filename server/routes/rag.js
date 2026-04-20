const express = require('express');
const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true, enabled: false });
});

router.get('/status/:moduleId', (req, res) => {
  const moduleId = req.params?.moduleId != null ? String(req.params.moduleId) : '';
  res.json({
    moduleId,
    status: 'disabled',
    enabled: false,
    indexed: false,
    booksIndexed: 0,
    lastUpdated: null,
  });
});

router.get('/', (req, res) => {
  res.json({ ok: true, enabled: false });
});

module.exports = router;
