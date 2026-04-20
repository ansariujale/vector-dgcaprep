const express = require('express');
const router = express.Router();

// TODO: Implement external-pdfs routes
router.get('/', (req, res) => {
  res.json({ message: 'External PDFs routes not implemented yet' });
});

module.exports = router;