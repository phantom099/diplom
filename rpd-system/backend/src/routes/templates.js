// backend/src/routes/templates.js
const express = require("express");
const router = express.Router();
const { pool } = require("../db");

// список шаблонов
router.get("/templates", async (req, res, next) => {
  try {
    const r = await pool.query(`SELECT id, name, schema, updated_at FROM templates ORDER BY id`);
    res.json(r.rows);
  } catch (e) {
    next(e);
  }
});

// один шаблон
router.get("/templates/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Bad template id" });

    const r = await pool.query(`SELECT id, name, schema, updated_at FROM templates WHERE id=$1`, [id]);
    if (r.rowCount === 0) return res.status(404).json({ error: "Template not found" });

    res.json(r.rows[0]);
  } catch (e) {
    next(e);
  }
});

// обновить schema (редактор шаблона)
router.put("/templates/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Bad template id" });

    const name = typeof req.body?.name === "string" ? req.body.name : null;
    const schema = req.body?.schema;

    if (!schema || typeof schema !== "object") {
      return res.status(400).json({ error: "schema must be an object" });
    }

    const r = await pool.query(
      `
      UPDATE templates
      SET name = COALESCE($2, name),
          schema = $1::jsonb,
          updated_at = now()
      WHERE id = $3
      RETURNING id, name, schema, updated_at
      `,
      [JSON.stringify(schema), name, id]
    );

    if (r.rowCount === 0) return res.status(404).json({ error: "Template not found" });

    res.json(r.rows[0]);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
