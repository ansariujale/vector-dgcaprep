const express = require('express');
const router = express.Router();

// TODO: Implement feed-posts routes
router.get('/', (req, res) => {
  res.json({ message: 'Feed posts routes not implemented yet' });
});

module.exports = router;