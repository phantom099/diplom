const express = require('express');
const router = express.Router();

const { query, normalizeDisciplineName } = require('../db');

function text(value) {
  return String(value ?? '').trim();
}

function parseYear(value) {
  const raw = text(value);
  if (!raw) return null;

  const match = raw.match(/(20\d{2})/);
  if (!match) return null;

  const year = Number(match[1]);
  return Number.isFinite(year) ? year : null;
}

function jsonObject(value, fallback = {}) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  return fallback;
}

function jsonArray(value, fallback = []) {
  if (Array.isArray(value)) return value;
  return fallback;
}

async function getDisciplineByIndex(index) {
  const result = await query(
    `
    SELECT idx, name, hours, semesters, meta
    FROM disciplines
    WHERE idx = $1
    LIMIT 1
    `,
    [index]
  );

  if (result.rowCount === 0) {
    console.log('[RPD] discipline not found by index =', index);
    return null;
  }

  const row = result.rows[0];
  const discipline = {
    index: row.idx,
    name: row.name,
    hours: row.hours || {},
    semesters: row.semesters || {},
    ...(row.meta || {}),
  };

  return discipline;
}

function pickCurrentDisciplineMeta(discipline = {}, draft = {}) {
  const titlePage = jsonObject(draft.titlePage, {});
  return {
    faculty: text(titlePage.faculty || discipline.faculty),
    department: text(titlePage.department || discipline.department),
    direction: text(titlePage.direction || discipline.direction),
    profile: text(titlePage.profile || discipline.profile),
    qualification: text(titlePage.qualification || discipline.qualification),
    studyForm: text(titlePage.form || discipline.form),
    controlForm: text(titlePage.controlForm || discipline.controlForm),
    semesterLabel: text(titlePage.semesterLabel || discipline.semesterLabel),
    planYearLabel: text(titlePage.year || discipline.year),
  };
}

function buildDraftFromRow(row) {
  return {
    disciplineIndex: text(row.discipline_idx),
    disciplineName: text(row.discipline_name),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    goal: text(row.goal),
    tasks: text(row.tasks),
    titlePage: jsonObject(row.title_page, {}),
    approval: jsonObject(row.approval, {}),
    sections: jsonObject(row.sections, {}),
    workload: jsonArray(row.workload, []),
    thematicPlan: jsonArray(row.thematic_plan, []),
  };
}

function buildRecordResponse(row) {
  if (!row) return null;

  return {
    id: row.id,
    disciplineIndex: text(row.discipline_idx),
    disciplineName: text(row.discipline_name),
    planYear: row.plan_year,
    planYearLabel: text(row.plan_year_label),
    direction: text(row.direction),
    profile: text(row.profile),
    qualification: text(row.qualification),
    studyForm: text(row.study_form),
    faculty: text(row.faculty),
    department: text(row.department),
    controlForm: text(row.control_form),
    semesterLabel: text(row.semester_label),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    draft: buildDraftFromRow(row),
  };
}

// POST /api/rpd-records/:index
router.post('/rpd-records/:index', async (req, res) => {
  try {
    const index = decodeURIComponent(req.params.index);
    console.log('[RPD:SAVE] index =', index);
    console.log('[RPD:SAVE] body keys =', Object.keys(req.body || {}));

    const discipline = await getDisciplineByIndex(index);
    console.log('[RPD:SAVE] discipline from DB =', discipline);

    if (!discipline) {
      return res.status(404).json({ error: 'Дисциплина не найдена' });
    }

    const draft = jsonObject(req.body?.draft, req.body || {});
    const titlePage = jsonObject(draft.titlePage, {});
    const approval = jsonObject(draft.approval, {});
    const sections = jsonObject(draft.sections, {});
    const workload = jsonArray(draft.workload, []);
    const thematicPlan = jsonArray(draft.thematicPlan, []);

    const meta = pickCurrentDisciplineMeta(discipline, draft);

    const disciplineName = text(draft.disciplineName || discipline.name);
    const disciplineIdx = text(draft.disciplineIndex || discipline.index || index);
    const disciplineNameNorm = normalizeDisciplineName(disciplineName);

    const planYear = parseYear(meta.planYearLabel);
    const goal = text(draft.goal);
    const tasks = text(draft.tasks);

    const sourceMeta = {
      discipline,
      savedFrom: 'ui',
    };

    console.log('[RPD:SAVE] payload =', {
      disciplineIdx,
      disciplineName,
      disciplineNameNorm,
      planYear,
      planYearLabel: meta.planYearLabel,
      direction: meta.direction,
      profile: meta.profile,
      qualification: meta.qualification,
      studyForm: meta.studyForm,
      faculty: meta.faculty,
      department: meta.department,
      controlForm: meta.controlForm,
      semesterLabel: meta.semesterLabel,
      workloadRows: workload.length,
      thematicPlanRows: thematicPlan.length,
    });

    const sql = `
      INSERT INTO rpd_records (
        discipline_idx,
        discipline_name,
        discipline_name_norm,
        plan_year,
        plan_year_label,
        direction,
        profile,
        qualification,
        study_form,
        faculty,
        department,
        control_form,
        semester_label,
        goal,
        tasks,
        title_page,
        approval,
        sections,
        workload,
        thematic_plan,
        source_meta,
        created_at,
        updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16::jsonb, $17::jsonb, $18::jsonb, $19::jsonb, $20::jsonb,
        $21::jsonb, now(), now()
      )
      ON CONFLICT (discipline_name_norm, plan_year, direction, profile)
      DO UPDATE SET
        discipline_idx = EXCLUDED.discipline_idx,
        discipline_name = EXCLUDED.discipline_name,
        plan_year_label = EXCLUDED.plan_year_label,
        qualification = EXCLUDED.qualification,
        study_form = EXCLUDED.study_form,
        faculty = EXCLUDED.faculty,
        department = EXCLUDED.department,
        control_form = EXCLUDED.control_form,
        semester_label = EXCLUDED.semester_label,
        goal = EXCLUDED.goal,
        tasks = EXCLUDED.tasks,
        title_page = EXCLUDED.title_page,
        approval = EXCLUDED.approval,
        sections = EXCLUDED.sections,
        workload = EXCLUDED.workload,
        thematic_plan = EXCLUDED.thematic_plan,
        source_meta = EXCLUDED.source_meta,
        updated_at = now()
      RETURNING *;
    `;

    const params = [
      disciplineIdx,
      disciplineName,
      disciplineNameNorm,
      planYear,
      meta.planYearLabel,
      meta.direction,
      meta.profile,
      meta.qualification,
      meta.studyForm,
      meta.faculty,
      meta.department,
      meta.controlForm,
      meta.semesterLabel,
      goal,
      tasks,
      JSON.stringify(titlePage),
      JSON.stringify(approval),
      JSON.stringify(sections),
      JSON.stringify(workload),
      JSON.stringify(thematicPlan),
      JSON.stringify(sourceMeta),
    ];

    const result = await query(sql, params);
    console.log('[RPD:SAVE] saved row =', result.rows[0]);

    return res.json({
      message: 'РПД сохранена в БД',
      record: buildRecordResponse(result.rows[0]),
    });
  } catch (err) {
    console.error('SAVE RPD RECORD ERROR:', err);
    return res.status(500).json({
      error: 'Ошибка сохранения РПД',
      details: err?.message || String(err),
    });
  }
});

// GET /api/rpd-records/current/:index
router.get('/rpd-records/current/:index', async (req, res) => {
  try {
    const index = decodeURIComponent(req.params.index);
    console.log('[RPD:CURRENT] index =', index);

    const discipline = await getDisciplineByIndex(index);
    console.log('[RPD:CURRENT] discipline =', discipline);

    if (!discipline) {
      return res.status(404).json({ error: 'Дисциплина не найдена' });
    }

    const disciplineName = text(discipline.name);
    const disciplineNameNorm = normalizeDisciplineName(disciplineName);
    const currentYear = parseYear(discipline.year);

    console.log('[RPD:CURRENT] lookup =', {
      disciplineName,
      disciplineNameNorm,
      currentYear,
    });

    let result;

    if (currentYear !== null) {
      result = await query(
        `
        SELECT *
        FROM rpd_records
        WHERE discipline_name_norm = $1
          AND plan_year = $2
        ORDER BY updated_at DESC
        LIMIT 1
        `,
        [disciplineNameNorm, currentYear]
      );

      if (result.rowCount === 0) {
        result = await query(
          `
          SELECT *
          FROM rpd_records
          WHERE discipline_name_norm = $1
          ORDER BY plan_year DESC NULLS LAST, updated_at DESC
          LIMIT 1
          `,
          [disciplineNameNorm]
        );
      }
    } else {
      result = await query(
        `
        SELECT *
        FROM rpd_records
        WHERE discipline_name_norm = $1
        ORDER BY plan_year DESC NULLS LAST, updated_at DESC
        LIMIT 1
        `,
        [disciplineNameNorm]
      );
    }

    console.log('[RPD:CURRENT] found rows =', result.rowCount);
    console.log('[RPD:CURRENT] row =', result.rows[0] || null);

    return res.json({
      record: buildRecordResponse(result.rows[0] || null),
    });
  } catch (err) {
    console.error('GET CURRENT RPD RECORD ERROR:', err);
    return res.status(500).json({
      error: 'Ошибка загрузки РПД',
      details: err?.message || String(err),
    });
  }
});

// GET /api/rpd-records/previous/:index
router.get('/rpd-records/previous/:index', async (req, res) => {
  try {
    const index = decodeURIComponent(req.params.index);
    console.log('[RPD:PREVIOUS] index =', index);

    const discipline = await getDisciplineByIndex(index);
    console.log('[RPD:PREVIOUS] discipline =', discipline);

    if (!discipline) {
      return res.status(404).json({ error: 'Дисциплина не найдена' });
    }

    const disciplineName = text(discipline.name);
    const disciplineNameNorm = normalizeDisciplineName(disciplineName);
    const currentYear = parseYear(discipline.year);

    console.log('[RPD:PREVIOUS] lookup =', {
      disciplineName,
      disciplineNameNorm,
      currentYear,
    });

    let result;

    if (currentYear !== null) {
      result = await query(
        `
        SELECT *
        FROM rpd_records
        WHERE discipline_name_norm = $1
          AND plan_year IS NOT NULL
          AND plan_year < $2
        ORDER BY plan_year DESC, updated_at DESC
        LIMIT 1
        `,
        [disciplineNameNorm, currentYear]
      );

      if (result.rowCount === 0) {
        result = await query(
          `
          SELECT *
          FROM rpd_records
          WHERE discipline_name_norm = $1
          ORDER BY plan_year DESC NULLS LAST, updated_at DESC
          LIMIT 1
          `,
          [disciplineNameNorm]
        );
      }
    } else {
      result = await query(
        `
        SELECT *
        FROM rpd_records
        WHERE discipline_name_norm = $1
        ORDER BY plan_year DESC NULLS LAST, updated_at DESC
        LIMIT 1
        `,
        [disciplineNameNorm]
      );
    }

    console.log('[RPD:PREVIOUS] found rows =', result.rowCount);
    console.log('[RPD:PREVIOUS] row =', result.rows[0] || null);

    return res.json({
      record: buildRecordResponse(result.rows[0] || null),
    });
  } catch (err) {
    console.error('GET PREVIOUS RPD RECORD ERROR:', err);
    return res.status(500).json({
      error: 'Ошибка загрузки прошлогодней РПД',
      details: err?.message || String(err),
    });
  }
});

module.exports = router;