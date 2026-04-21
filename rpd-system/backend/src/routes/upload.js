const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const XLSX = require("xlsx");

const normalizePlan = require("../utils/normalizePlan");
const { pool } = require("../db");

const router = express.Router();

const uploadsDir = path.join(__dirname, "../uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `study-plan-${Date.now()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const name = (file.originalname || "").toLowerCase();
  const ok = name.endsWith(".xlsx") || name.endsWith(".xls");
  if (ok) cb(null, true);
  else cb(new Error("Только .xlsx/.xls файлы"), false);
};

const upload = multer({ storage, fileFilter });

async function upsertDiscipline(client, d, planMeta) {
  const idx = String(d.index ?? "").trim();
  const name = String(d.name ?? "").trim();

  const hours = d.hours ?? {};
  const semesters = d.semesters ?? {};
  const meta = {
    ...(planMeta || {}),
    controlForm: String(d.controlForm ?? "").trim(),
    semesterLabel: String(d.semesterLabel ?? "").trim(),
  };

  if (!idx || !name) {
    console.log("[UPLOAD] skip discipline without idx/name =", { idx, name, raw: d });
    return;
  }

  await client.query(
    `
    INSERT INTO disciplines(idx, name, hours, semesters, meta)
    VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)
    ON CONFLICT (idx) DO UPDATE
      SET name = EXCLUDED.name,
          hours = EXCLUDED.hours,
          semesters = EXCLUDED.semesters,
          meta = EXCLUDED.meta,
          updated_at = now()
  `,
    [idx, name, JSON.stringify(hours), JSON.stringify(semesters), JSON.stringify(meta)]
  );
}

router.post(
  "/upload-plan",
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || String(err) });
      next();
    });
  },
  async (req, res) => {
    const client = await pool.connect();

    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Файл не загружен (поле должно называться "file")' });
      }

      console.log("[UPLOAD] file =", {
        originalname: req.file.originalname,
        filename: req.file.filename,
        path: req.file.path,
      });

      const filePath = req.file.path;
      const workbook = XLSX.readFile(filePath);

      console.log("[UPLOAD] workbook sheets =", workbook.SheetNames);

      let best = { sheetName: null, disciplines: [], meta: {} };

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];

        const raw = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          blankrows: false,
        });

        const parsed = normalizePlan(raw);

        console.log("[UPLOAD] parsed sheet =", {
          sheetName,
          disciplines: parsed.disciplines.length,
          meta: parsed.meta || {},
        });

        if (parsed.disciplines.length > best.disciplines.length) {
          best = {
            sheetName,
            disciplines: parsed.disciplines,
            meta: parsed.meta || {},
          };
        }
      }

      console.log("[UPLOAD] best sheet =", best.sheetName);
      console.log("[UPLOAD] disciplines parsed =", best.disciplines.length);
      console.log("[UPLOAD] meta =", best.meta);
      console.log("[UPLOAD] first 3 disciplines =", best.disciplines.slice(0, 3));

      await client.query("BEGIN");

      for (const d of best.disciplines) {
        await upsertDiscipline(client, d, best.meta);
      }

      const check = await client.query('SELECT COUNT(*)::int AS count FROM disciplines');
      console.log('[UPLOAD] disciplines in DB after upsert =', check.rows[0].count);

      await client.query("COMMIT");

      return res.json({
        message: "Файл загружен, обработан и сохранён в БД",
        filename: req.file.filename,
        sheetUsed: best.sheetName,
        count: best.disciplines.length,
        meta: best.meta,
        disciplines: best.disciplines,
      });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("UPLOAD-PARSE ERROR:", err);
      return res.status(500).json({
        error: "Ошибка обработки Excel/сохранения в БД",
        details: err?.message || String(err),
        stack: err?.stack || null,
      });
    } finally {
      client.release();
    }
  }
);

module.exports = router;