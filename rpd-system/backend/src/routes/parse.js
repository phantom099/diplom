// src/routes/parse.js
const express = require('express');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const normalizePlan = require('../utils/normalizePlan');
const store = require('../services/disciplineStore');

const router = express.Router();

router.post('/parse-plan', (req, res) => {
  const { filename } = req.body;
  if (!filename) {
    return res.status(400).json({ error: 'Не указан filename' });
  }

  const filePath = path.join(__dirname, '../uploads', filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Файл не найден' });
  }

  try {
    console.log('📦 Читаем Excel...');
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.SheetNames[0];
    const raw = XLSX.utils.sheet_to_json(
      workbook.Sheets[sheet],
      { header: 1 }
    );

    console.log('📊 Строк:', raw.length);

    const disciplines = normalizePlan(raw);

    store.set(disciplines);

    res.json({
      message: 'Учебный план обработан',
      count: disciplines.length
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
