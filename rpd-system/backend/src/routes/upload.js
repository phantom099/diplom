const express = require('express');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// настройка хранилища
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'src/uploads');
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `study-plan-${Date.now()}${ext}`);
  }
});

// фильтр — принимаем только xlsx
const fileFilter = (req, file, cb) => {
    // разрешаем все xlsx
    if (file.originalname.endsWith('.xlsx')) {
      cb(null, true);
    } else {
      cb(new Error('Только .xlsx файлы'), false);
    }
  };
  
const upload = multer({ storage, fileFilter });

// POST /api/upload-plan
router.post('/upload-plan', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }

  res.json({
    message: 'Файл успешно загружен',
    filename: req.file.filename,
    path: req.file.path
  });
});

module.exports = router;
