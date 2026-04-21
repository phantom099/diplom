const express = require('express');
const cors = require('cors');

const { initDb } = require('./db');

const uploadRoutes = require('./routes/upload');
const parseRoutes = require('./routes/parse');
const disciplineRoutes = require('./routes/discipline');
const rpdRoutes = require('./routes/rpd');
const rpdDocxRoutes = require('./routes/rpdDocx');
const rpdRecordsRoutes = require('./routes/rpdRecords');

const app = express();
const PORT = Number(process.env.PORT || 3001);
console.log('=== BACKEND MARKER 777 ===');
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api', uploadRoutes);
app.use('/api', parseRoutes);
app.use('/api', disciplineRoutes);
app.use('/api', rpdRoutes);
app.use('/api', rpdDocxRoutes);
app.use('/api', rpdRecordsRoutes);

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    details: err?.message || String(err),
  });
});

async function start() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`Server started on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();