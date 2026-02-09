// backend/src/index.js

const express = require('express');
const path = require('path');
const app = express();
const PORT = 3001;

// парсинг JSON тела запроса
app.use(express.json());

// ------------------------
// Роуты
// ------------------------
const parseRoutes = require('./routes/parse');          // POST /api/parse-plan
const disciplineRoutes = require('./routes/discipline'); // GET /api/disciplines, GET /api/disciplines/:index
const rpdRoutes = require('./routes/rpd');              // POST /api/rpd/:index
const rpdDocxRoutes = require('./routes/rpdDocx');

// Подключение роутов
app.use('/api', parseRoutes);
app.use('/api', disciplineRoutes);
app.use('/api', rpdRoutes);
app.use('/api', rpdDocxRoutes); 

// ------------------------
// Тест корневого маршрута
// ------------------------
app.get('/', (req, res) => {
  res.send('RPD System Backend is running');
});

// ------------------------
// Запуск сервера
// ------------------------
app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`);
});
