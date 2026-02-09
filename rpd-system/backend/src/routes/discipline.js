// src/routes/discipline.js
const express = require('express');
const router = express.Router();
const store = require('../services/disciplineStore');

// список
router.get('/disciplines', (req, res) => {
  res.json(store.getAll());
});

// одна дисциплина
router.get('/disciplines/:index', (req, res) => {
  const index = decodeURIComponent(req.params.index);
  const discipline = store.getByIndex(index);

  if (!discipline) {
    return res.status(404).json({ error: 'Дисциплина не найдена' });
  }

  res.json(discipline);
});

module.exports = router;
