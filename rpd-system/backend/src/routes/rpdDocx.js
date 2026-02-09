// backend/src/routes/rpdDocx.js
const express = require('express');
const router = express.Router();
const { Document, Packer, Paragraph, TextRun } = require('docx');
const store = require('../services/disciplineStore');

// GET /api/rpd-docx/:index
router.get('/rpd-docx/:index', async (req, res) => {
  const index = decodeURIComponent(req.params.index);
  const discipline = store.getByIndex(index);

  if (!discipline) {
    return res.status(404).json({ error: 'Дисциплина не найдена' });
  }

  // Создание документа
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: `Учебная дисциплина: ${discipline.name}`, bold: true, size: 32 })
            ],
            spacing: { after: 300 }
          }),
          new Paragraph({ text: `Индекс: ${discipline.index}`, spacing: { after: 200 } }),

          new Paragraph({ text: 'Цели дисциплины:', spacing: { after: 100 } }),
          ...(discipline.goals || []).map(goal => new Paragraph({ text: `- ${goal}` })),

          new Paragraph({ text: 'Задачи дисциплины:', spacing: { after: 100 } }),
          ...(discipline.tasks || []).map(task => new Paragraph({ text: `- ${task}` })),

          new Paragraph({ text: 'Компетенции:', spacing: { after: 100 } }),
          ...(discipline.competencies || []).map(comp => new Paragraph({ text: `- ${comp}` })),

          new Paragraph({ text: 'Часы:', spacing: { after: 100 } }),
          new Paragraph({ text: `Всего: ${discipline.hours.total}, Лекции: ${discipline.hours.lectures}, Практики: ${discipline.hours.practice}, Лабораторные: ${discipline.hours.labs}` })
        ]
      }
    ]
  });

  // Генерация буфера
  const buffer = await Packer.toBuffer(doc);

  // Безопасное имя файла с кириллицей
  const safeFileName = encodeURIComponent(`${discipline.index}.docx`);

  // Отправка файла как attachment
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${safeFileName}`
  );
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  res.send(buffer);
});

module.exports = router;
