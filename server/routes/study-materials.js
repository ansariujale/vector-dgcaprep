const express = require('express');
const router = express.Router();

// TODO: Implement study-materials routes
router.get('/', (req, res) => {
  res.json({ message: 'Study materials routes not implemented yet' });
});

module.exports = router;