// backend/src/routes/rpd.js
const express = require('express');
const router = express.Router();
const store = require('../services/disciplineStore');

// POST /api/rpd/:index
router.post('/rpd/:index', (req, res) => {
  const index = decodeURIComponent(req.params.index);
  const discipline = store.getByIndex(index);

  if (!discipline) {
    return res.status(404).json({ error: 'Дисциплина не найдена' });
  }

  // Каркас РПД (шаблон)
  const rpd = {
    index: discipline.index,
    name: discipline.name,
    hours: discipline.hours,
    semesters: discipline.semesters,
    goals: [
      `Овладение базовыми знаниями по дисциплине "${discipline.name}"`,
      `Формирование навыков управления в технических системах`
    ],
    tasks: [
      'Изучение теоретического материала',
      'Выполнение практических и лабораторных работ',
      'Разработка индивидуальных и групповых проектов'
    ],
    competencies: [
      'ПК-1: способность применять методы управления техническими системами',
      'ПК-2: умение анализировать и моделировать технические процессы',
      'ОК-1: коммуникативные навыки',
      'ОК-2: способность к самообразованию и исследовательской деятельности'
    ]
  };

  res.json({
    message: `Каркас РПД для ${discipline.name} сформирован`,
    rpd
  });
});

module.exports = router;
