// backend/src/routes/dictionaries.js
const express = require("express");
const router = express.Router();
const { pool } = require("../db");

// получить все словари + опции
router.get("/dictionaries", async (req, res, next) => {
  try {
    const d = await pool.query(`SELECT id, key, title FROM dictionaries ORDER BY id`);
    const ids = d.rows.map((x) => x.id);

    let opts = [];
    if (ids.length) {
      const r = await pool.query(
        `SELECT dictionary_id, value, label
         FROM dictionary_options
         WHERE dictionary_id = ANY($1::int[])
         ORDER BY id`,
        [ids]
      );
      opts = r.rows;
    }

    const byId = new Map();
    for (const dict of d.rows) byId.set(dict.id, { ...dict, options: [] });

    for (const o of opts) {
      const item = byId.get(o.dictionary_id);
      if (item) item.options.push({ value: o.value, label: o.label });
    }

    res.json(Array.from(byId.values()));
  } catch (e) {
    next(e);
  }
});

// заменить опции словаря целиком (удобно для редактора)
router.put("/dictionaries/:key/options", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const key = decodeURIComponent(req.params.key);
    const options = Array.isArray(req.body?.options) ? req.body.options : [];

    await client.query("BEGIN");

    const d = await client.query(`SELECT id FROM dictionaries WHERE key=$1`, [key]);
    if (d.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Dictionary not found" });
    }

    const dictId = d.rows[0].id;

    await client.query(`DELETE FROM dictionary_options WHERE dictionary_id=$1`, [dictId]);

    for (const o of options) {
      const value = String(o?.value ?? "").trim();
      const label = String(o?.label ?? value).trim();
      if (!value) continue;

      await client.query(
        `INSERT INTO dictionary_options(dictionary_id, value, label)
         VALUES ($1, $2, $3)`,
        [dictId, value, label]
      );
    }

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    next(e);
  } finally {
    client.release();
  }
});

module.exports = router;
