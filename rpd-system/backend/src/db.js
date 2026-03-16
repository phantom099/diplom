const { Pool, Client } = require('pg');

const DB_HOST = process.env.PGHOST || 'localhost';
const DB_PORT = Number(process.env.PGPORT || 5432);
const DB_USER = process.env.PGUSER || process.env.USER || 'postgres';
const DB_PASSWORD = process.env.PGPASSWORD || '';
const TARGET_DB = process.env.PGDATABASE || 'rpd_system';

let internalPool = null;

function quoteIdent(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function normalizeDisciplineName(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getPool() {
  if (!internalPool) {
    throw new Error('Database pool is not initialized. Call initDb() first.');
  }
  return internalPool;
}

const pool = {
  query(text, params = []) {
    return getPool().query(text, params);
  },
  connect() {
    return getPool().connect();
  },
  end() {
    return getPool().end();
  },
};

async function query(text, params = []) {
  return getPool().query(text, params);
}

async function connectAdminClient() {
  const candidates = Array.from(
    new Set(
      [
        process.env.PGADMINDB,
        'postgres',
        process.env.USER,
        'template1',
      ].filter(Boolean)
    )
  );

  let lastError = null;

  for (const database of candidates) {
    const client = new Client({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database,
    });

    try {
      await client.connect();
      return client;
    } catch (err) {
      lastError = err;
      try {
        await client.end();
      } catch (_) {}
    }
  }

  throw lastError || new Error('Could not connect to PostgreSQL admin database');
}

async function ensureDatabaseExists() {
  const client = await connectAdminClient();

  try {
    const existsResult = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [TARGET_DB]
    );

    if (existsResult.rowCount === 0) {
      await client.query(`CREATE DATABASE ${quoteIdent(TARGET_DB)}`);
      console.log(`Database created: ${TARGET_DB}`);
    }
  } catch (err) {
    if (err && err.code !== '42P04') {
      throw err;
    }
  } finally {
    await client.end();
  }
}

async function ensureBaseTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS disciplines (
      idx TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      hours JSONB NOT NULL DEFAULT '{}'::jsonb,
      semesters JSONB NOT NULL DEFAULT '{}'::jsonb,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS discipline_content (
      discipline_idx TEXT PRIMARY KEY REFERENCES disciplines(idx) ON DELETE CASCADE,
      goals JSONB NOT NULL DEFAULT '[]'::jsonb,
      tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
      competencies JSONB NOT NULL DEFAULT '[]'::jsonb,
      test_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS rpd_documents (
      discipline_idx TEXT NOT NULL REFERENCES disciplines(idx) ON DELETE CASCADE,
      template_id INT NOT NULL DEFAULT 1,
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (discipline_idx, template_id)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS templates (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      schema JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS dictionaries (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS dictionary_options (
      id SERIAL PRIMARY KEY,
      dictionary_id INT NOT NULL REFERENCES dictionaries(id) ON DELETE CASCADE,
      value TEXT NOT NULL,
      label TEXT NOT NULL
    );
  `);
}

async function ensureRpdRecordsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rpd_records (
      id BIGSERIAL PRIMARY KEY,

      discipline_idx TEXT NOT NULL DEFAULT '',
      discipline_name TEXT NOT NULL,
      discipline_name_norm TEXT NOT NULL,

      plan_year INT,
      plan_year_label TEXT NOT NULL DEFAULT '',

      direction TEXT NOT NULL DEFAULT '',
      profile TEXT NOT NULL DEFAULT '',
      qualification TEXT NOT NULL DEFAULT '',
      study_form TEXT NOT NULL DEFAULT '',

      faculty TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',

      control_form TEXT NOT NULL DEFAULT '',
      semester_label TEXT NOT NULL DEFAULT '',

      goal TEXT NOT NULL DEFAULT '',
      tasks TEXT NOT NULL DEFAULT '',

      title_page JSONB NOT NULL DEFAULT '{}'::jsonb,
      approval JSONB NOT NULL DEFAULT '{}'::jsonb,
      sections JSONB NOT NULL DEFAULT '{}'::jsonb,

      workload JSONB NOT NULL DEFAULT '[]'::jsonb,
      thematic_plan JSONB NOT NULL DEFAULT '[]'::jsonb,

      source_meta JSONB NOT NULL DEFAULT '{}'::jsonb,

      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

      UNIQUE (discipline_name_norm, plan_year, direction, profile)
    );
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS rpd_records_lookup_idx
      ON rpd_records (discipline_name_norm, direction, profile, plan_year DESC);
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS rpd_records_updated_idx
      ON rpd_records (updated_at DESC);
  `);
}

async function ensureSeedData() {
  await pool.query(`
    INSERT INTO templates (id, name, schema)
    VALUES (1, 'Основной шаблон', '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;
  `);

  await pool.query(`
    INSERT INTO dictionaries (key, title)
    VALUES
      ('control_forms', 'Формы контроля'),
      ('study_forms', 'Формы обучения')
    ON CONFLICT (key) DO NOTHING;
  `);

  const controlForms = await pool.query(
    `SELECT id FROM dictionaries WHERE key = 'control_forms' LIMIT 1`
  );

  if (controlForms.rowCount > 0) {
    const dictId = controlForms.rows[0].id;

    await pool.query(`DELETE FROM dictionary_options WHERE dictionary_id = $1`, [dictId]);
    await pool.query(
      `
      INSERT INTO dictionary_options (dictionary_id, value, label)
      VALUES
        ($1, 'зачет', 'Зачет'),
        ($1, 'экзамен', 'Экзамен'),
        ($1, 'дифзачет', 'Дифференцированный зачет')
      `,
      [dictId]
    );
  }

  const studyForms = await pool.query(
    `SELECT id FROM dictionaries WHERE key = 'study_forms' LIMIT 1`
  );

  if (studyForms.rowCount > 0) {
    const dictId = studyForms.rows[0].id;

    await pool.query(`DELETE FROM dictionary_options WHERE dictionary_id = $1`, [dictId]);
    await pool.query(
      `
      INSERT INTO dictionary_options (dictionary_id, value, label)
      VALUES
        ($1, 'очная', 'Очная'),
        ($1, 'очно-заочная', 'Очно-заочная'),
        ($1, 'заочная', 'Заочная')
      `,
      [dictId]
    );
  }
}

async function initDb() {
  await ensureDatabaseExists();

  internalPool = new Pool({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: TARGET_DB,
    max: 10,
  });

  await pool.query('SELECT 1');

  await ensureBaseTables();
  await ensureRpdRecordsTable();
  await ensureSeedData();

  console.log(
    `PostgreSQL connected as "${DB_USER}" to "${TARGET_DB}", tables are ready`
  );
}

module.exports = {
  pool,
  query,
  initDb,
  normalizeDisciplineName,
  getPool,
};