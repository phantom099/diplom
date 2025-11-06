const express = require('express');
const cors = require('cors');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors({
  origin: 'http://localhost:3000', // React dev server
  credentials: true
}));
app.use(express.json());
app.use(express.static('public'));


// Настраиваем загрузку файлов
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

// 📊 Улучшенная функция парсинга Excel с валидацией
function parseExcelToJson(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    console.log('📁 Данные из Excel:', jsonData);
    
    if (jsonData.length === 0) {
      return {
        success: false,
        error: 'Файл пустой'
      };
    }

    // 🎯 УМНЫЙ ПОИСК СТОЛБЦОВ ПО ЗАГОЛОВКАМ
    const headers = jsonData[0];
    console.log('📋 Заголовки:', headers);
    
    const findColumnIndex = (keywords) => {
      for (let keyword of keywords) {
        for (let i = 0; i < headers.length; i++) {
          if (headers[i] && headers[i].toString().toLowerCase().includes(keyword)) {
            return i;
          }
        }
      }
      return -1;
    };

    const nameIndex = findColumnIndex(['дисциплин', 'названи', 'предмет']);
    const semesterIndex = findColumnIndex(['семестр', 'сем']);
    const lecturesIndex = findColumnIndex(['лекци', 'лек']);
    const practicalIndex = findColumnIndex(['практик', 'практ']);
    const laboratoryIndex = findColumnIndex(['лабораторн', 'лаб']);
    const totalIndex = findColumnIndex(['всего', 'часов', 'трудоемкость']);
    const controlIndex = findColumnIndex(['контрол', 'аттестац', 'зачет', 'экзамен']);

    console.log('🎯 Найдены столбцы:', {
      name: nameIndex,
      semester: semesterIndex,
      lectures: lecturesIndex,
      practical: practicalIndex,
      laboratory: laboratoryIndex,
      total: totalIndex,
      control: controlIndex
    });

    let disciplines = [];
    let validationErrors = [];
    
    // 🔧 Функция для безопасного преобразования в число
    const safeParseInt = (value) => {
      if (value === null || value === undefined || value === '') return 0;
      
      // Если это формула Excel (начинается с =), возвращаем 0
      if (typeof value === 'string' && value.startsWith('=')) return 0;
      
      // Пытаемся преобразовать в число
      const num = parseInt(value);
      return isNaN(num) ? 0 : Math.max(0, num); // Отрицательные часы не допускаем
    };

    // Обрабатываем строки с данными
    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i];
      
      // Пропускаем пустые строки
      if (!row || row.length === 0 || !row.some(cell => cell && cell.toString().trim() !== '')) {
        continue;
      }

      const discipline = {
        name: nameIndex >= 0 ? (row[nameIndex] || 'Не указано') : 'Не указано',
        semester: semesterIndex >= 0 ? (row[semesterIndex] || 'Не указано') : 'Не указано',
        lectures: lecturesIndex >= 0 ? safeParseInt(row[lecturesIndex]) : 0,
        practical: practicalIndex >= 0 ? safeParseInt(row[practicalIndex]) : 0,
        laboratory: laboratoryIndex >= 0 ? safeParseInt(row[laboratoryIndex]) : 0,
        total: totalIndex >= 0 ? safeParseInt(row[totalIndex]) : 0,
        control: controlIndex >= 0 ? (row[controlIndex] || 'Не указано') : 'Не указано',
        rowNumber: i + 1,
        validation: {
          isValid: true,
          errors: []
        }
      };

      // 🚨 ПРОВЕРКА ВАЛИДНОСТИ ДАННЫХ
      
      // 1. Проверка названия дисциплины
      if (!discipline.name || discipline.name === 'Не указано') {
        discipline.validation.isValid = false;
        discipline.validation.errors.push('Не указано название дисциплины');
      }

      // 2. Проверка суммы часов
      const calculatedTotal = discipline.lectures + discipline.practical + discipline.laboratory;
      
      if (discipline.total === 0) {
        discipline.total = calculatedTotal;
        discipline.validation.warnings = ['Сумма часов рассчитана автоматически'];
      } else if (discipline.total !== calculatedTotal) {
        discipline.validation.isValid = false;
        discipline.validation.errors.push(`Сумма часов не совпадает: лекции(${discipline.lectures}) + практика(${discipline.practical}) + лабы(${discipline.laboratory}) = ${calculatedTotal}, но в таблице указано ${discipline.total}`);
      }

      // 3. Проверка формы контроля
      if (!discipline.control || discipline.control === 'Не указано') {
        discipline.validation.warnings = discipline.validation.warnings || [];
        discipline.validation.warnings.push('Не указана форма контроля');
      }

      // Собираем общие ошибки валидации
      if (!discipline.validation.isValid) {
        validationErrors.push({
          row: discipline.rowNumber,
          discipline: discipline.name,
          errors: discipline.validation.errors
        });
      }

      if (discipline.name && discipline.name !== 'Не указано') {
        disciplines.push(discipline);
      }
    }

    return {
      success: true,
      headers: headers,
      disciplines: disciplines,
      columnMapping: {
        name: nameIndex,
        semester: semesterIndex, 
        lectures: lecturesIndex,
        practical: practicalIndex,
        laboratory: laboratoryIndex,
        total: totalIndex,
        control: controlIndex
      },
      validation: {
        totalDisciplines: disciplines.length,
        validDisciplines: disciplines.filter(d => d.validation.isValid).length,
        errors: validationErrors,
        hasErrors: validationErrors.length > 0
      }
    };
    
  } catch (error) {
    console.error('❌ Ошибка парсинга Excel:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// 🚀 Маршруты API
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/status', (req, res) => {
  res.json({ 
    message: 'Сервер РПД системы работает!',
    status: 'success',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

app.post('/api/upload-excel', upload.single('excelFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Файл не был загружен'
      });
    }
    
    console.log('📁 Загружен файл:', req.file.originalname);
    
    const result = parseExcelToJson(req.file.path);
    
    // Удаляем временный файл после обработки
    try {
      fs.unlinkSync(req.file.path);
      console.log('✅ Временный файл удален');
    } catch (deleteError) {
      console.warn('⚠️ Не удалось удалить временный файл:', deleteError.message);
    }
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Файл успешно обработан',
        fileName: req.file.originalname,
        data: result
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
    
  } catch (error) {
    console.error('❌ Ошибка загрузки:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при обработке файла: ' + error.message
    });
  }
});

app.get('/api/test-data', (req, res) => {
  res.json({
    success: true,
    data: {
      headers: ['Дисциплина', 'Семестр', 'Лекции', 'Практика', 'Лаб. работы', 'Всего часов', 'Форма контроля'],
      disciplines: [
        {
          name: 'Теория автоматического управления',
          semester: '5',
          lectures: 36,
          practical: 18,
          laboratory: 18,
          total: 72,
          control: 'Экзамен',
          validation: { isValid: true, errors: [] }
        },
        {
          name: 'Программирование микроконтроллеров',
          semester: '6', 
          lectures: 32,
          practical: 16,
          laboratory: 24,
          total: 72,
          control: 'Зачет',
          validation: { isValid: true, errors: [] }
        }
      ],
      columnMapping: {
        name: 0,
        semester: 1,
        lectures: 2,
        practical: 3,
        laboratory: 4,
        total: 5,
        control: 6
      },
      validation: {
        totalDisciplines: 2,
        validDisciplines: 2,
        errors: [],
        hasErrors: false
      }
    }
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint не найден'
  });
});

app.use((error, req, res, next) => {
  console.error('🚨 Глобальная ошибка:', error);
  res.status(500).json({
    success: false,
    error: 'Внутренняя ошибка сервера'
  });
});

function ensureDirectories() {
  const directories = ['uploads', 'public'];
  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir);
      console.log(`📁 Создана папка: ${dir}`);
    }
  });
}

app.listen(PORT, () => {
  ensureDirectories();
  console.log('=== РПД СИСТЕМА ===');
  console.log(`🚀 Сервер запущен: http://localhost:${PORT}`);
  console.log('===================');
});