const express = require("express");
const router = express.Router();
const { pool } = require("../db");

router.get("/disciplines", async (req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT idx, name, hours, semesters, meta
       FROM disciplines
       ORDER BY idx`
    );

    res.json(
      r.rows.map((x) => ({
        index: x.idx,
        name: x.name,
        hours: x.hours,
        semesters: x.semesters,
        ...(x.meta || {}),
      }))
    );
  } catch (e) {
    next(e);
  }
});

router.get("/disciplines/:index", async (req, res, next) => {
  try {
    const idx = decodeURIComponent(req.params.index);
    const r = await pool.query(
      `SELECT idx, name, hours, semesters, meta
       FROM disciplines
       WHERE idx = $1`,
      [idx]
    );

    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Дисциплина не найдена" });
    }

    const x = r.rows[0];
    res.json({
      index: x.idx,
      name: x.name,
      hours: x.hours,
      semesters: x.semesters,
      ...(x.meta || {}),
    });
  } catch (e) {
    next(e);
  }
});

router.get("/disciplines/:index/content", async (req, res, next) => {
  try {
    const idx = decodeURIComponent(req.params.index);

    const r = await pool.query(
      `SELECT discipline_idx, goals, tasks, competencies, test_questions
       FROM discipline_content
       WHERE discipline_idx = $1`,
      [idx]
    );

    if (r.rowCount === 0) {
      return res.json({
        discipline_idx: idx,
        goals: [],
        tasks: [],
        competencies: [],
        test_questions: [],
      });
    }

    res.json(r.rows[0]);
  } catch (e) {
    next(e);
  }
});

router.put("/disciplines/:index/content", async (req, res, next) => {
  try {
    const idx = decodeURIComponent(req.params.index);

    const goals = Array.isArray(req.body?.goals) ? req.body.goals.map(String) : [];
    const tasks = Array.isArray(req.body?.tasks) ? req.body.tasks.map(String) : [];
    const competencies = Array.isArray(req.body?.competencies) ? req.body.competencies.map(String) : [];
    const test_questions = Array.isArray(req.body?.test_questions)
      ? req.body.test_questions.map(String)
      : [];

    const d = await pool.query(`SELECT idx FROM disciplines WHERE idx = $1`, [idx]);
    if (d.rowCount === 0) {
      return res.status(404).json({
        error: "Дисциплина не найдена (сначала загрузи учебный план)",
      });
    }

    await pool.query(
      `
      INSERT INTO discipline_content(discipline_idx, goals, tasks, competencies, test_questions)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (discipline_idx) DO UPDATE
        SET goals = EXCLUDED.goals,
            tasks = EXCLUDED.tasks,
            competencies = EXCLUDED.competencies,
            test_questions = EXCLUDED.test_questions,
            updated_at = now()
      `,
      [idx, goals, tasks, competencies, test_questions]
    );

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;