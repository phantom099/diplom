// backend/src/routes/rpdDocuments.js
const express = require("express");
const router = express.Router();
const { pool } = require("../db");

// получить документ по дисциплине (по умолчанию template_id=1)
router.get("/rpd-documents/:index", async (req, res, next) => {
  try {
    const idx = decodeURIComponent(req.params.index);
    const templateId = Number(req.query.templateId ?? 1);

    const r = await pool.query(
      `
      SELECT discipline_idx, template_id, data, updated_at
      FROM rpd_documents
      WHERE discipline_idx=$1 AND template_id=$2
      `,
      [idx, templateId]
    );

    if (r.rowCount === 0) {
      return res.json({
        discipline_idx: idx,
        template_id: templateId,
        data: {},
        updated_at: null,
      });
    }

    res.json(r.rows[0]);
  } catch (e) {
    next(e);
  }
});

// сохранить документ
router.put("/rpd-documents/:index", async (req, res, next) => {
  try {
    const idx = decodeURIComponent(req.params.index);
    const templateId = Number(req.query.templateId ?? 1);
    const data = req.body?.data;

    if (!data || typeof data !== "object") {
      return res.status(400).json({ error: "data must be an object" });
    }

    // проверим дисциплину
    const d = await pool.query(`SELECT idx FROM disciplines WHERE idx=$1`, [idx]);
    if (d.rowCount === 0) {
      return res.status(404).json({ error: "Дисциплина не найдена (сначала загрузи учебный план)" });
    }

    const r = await pool.query(
      `
      INSERT INTO rpd_documents(discipline_idx, template_id, data)
      VALUES ($1, $2, $3::jsonb)
      ON CONFLICT (discipline_idx, template_id) DO UPDATE
        SET data = EXCLUDED.data,
            updated_at = now()
      RETURNING discipline_idx, template_id, data, updated_at
      `,
      [idx, templateId, JSON.stringify(data)]
    );

    res.json(r.rows[0]);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
