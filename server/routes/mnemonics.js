const express = require('express');
const router = express.Router();

// TODO: Implement mnemonics routes
router.get('/', (req, res) => {
  res.json({ message: 'Mnemonics routes not implemented yet' });
});

module.exports = router;