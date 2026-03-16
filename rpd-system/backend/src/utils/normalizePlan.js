function safeStr(x) {
  if (x === null || x === undefined) return "";
  return String(x);
}

function toNum(v) {
  const s = safeStr(v).replace(",", ".").trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function rowToLower(row) {
  const out = new Array(row.length);
  for (let i = 0; i < row.length; i++) out[i] = safeStr(row[i]).toLowerCase();
  return out;
}

function isDisciplineIndex(value) {
  const v = safeStr(value).trim();
  return /^[А-ЯA-Z0-9]+(\.[А-ЯA-Z0-9]+)+$/.test(v);
}

function detectHeader(row) {
  if (!Array.isArray(row)) return null;

  const texts = rowToLower(row);

  let total = null;
  let lectures = null;
  let practice = null;
  let labs = null;
  const semesters = {};

  for (let c = 0; c < texts.length; c++) {
    const t = texts[c].trim();

    if (total === null && (t === "всего" || t.includes("всего") || t.includes("итого"))) {
      total = c;
    }
    if (lectures === null && t.includes("лек")) lectures = c;

    if (
      practice === null &&
      (t.includes("практ") || t.includes("семинар") || t.includes("сем./пр") || t.includes("сем./пр."))
    ) {
      practice = c;
    }

    if (labs === null && t.includes("лаб")) labs = c;

    const m = t.match(/(\d+)\s*сем/i);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 12) semesters[`s${n}`] = c;
    }
  }

  if (total === null || lectures === null) return null;

  return {
    total,
    lectures,
    practice,
    labs,
    semesters: Object.keys(semesters).length ? semesters : null,
  };
}

function sumSemesters(row, semMap) {
  if (!semMap) return 0;
  let s = 0;
  for (const k of Object.keys(semMap)) s += toNum(row[semMap[k]]);
  return s;
}

function fallbackHoursByFixedColumns(row) {
  const total = row.length > 39 ? toNum(row[39]) : 0;
  const lectures = row.length > 41 ? toNum(row[41]) : 0;
  const practice = row.length > 43 ? toNum(row[43]) : 0;
  const labs = row.length > 45 ? toNum(row[45]) : 0;

  return { total, lectures, practice, labs };
}

function findText(rows, regexp) {
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
      const text = safeStr(cell).trim();
      if (!text) continue;
      const m = text.match(regexp);
      if (m) return m[1]?.trim?.() || "";
    }
  }
  return "";
}

function extractPlanMeta(rows) {
  const qualification = findText(rows, /Квалификация\s*[-–]\s*(.+)/i);
  const direction = findText(rows, /Направление подготовки:\s*(.+)/i);
  const profile = findText(rows, /Профиль:\s*(.+)/i);
  const form = findText(rows, /Форма обучения:\s*(.+)/i);
  const year = findText(rows, /Год набора:\s*(.+)/i);

  return {
    faculty: "Факультет машиностроения",
    department: "Автоматика и управление",
    qualification,
    direction,
    profile,
    form,
    year,
  };
}

function buildSemesterLabel(semesters) {
  if (!semesters || typeof semesters !== "object") return "";

  const nums = Object.entries(semesters)
    .filter(([, value]) => toNum(value) > 0)
    .map(([key]) => Number(String(key).replace(/^s/, "")))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (!nums.length) return "";
  if (nums.length === 1) return `${nums[0]} семестр`;
  return `${nums.join(", ")} семестры`;
}

function inferControlFormFromRow(row) {
  // фиксированные колонки текущего шаблона учебного плана:
  // 29 - экзамены, 31 - зачёты, 33 - дифзачёты (в Excel 1-indexed)
  const exam = safeStr(row[28]).trim();
  const credit = safeStr(row[30]).trim();
  const diff = safeStr(row[32]).trim();

  if (exam) return "экзамен";
  if (diff) return "дифзачёт";
  if (credit) return "зачёт";
  return "";
}

function normalizePlan(rows) {
  const disciplines = [];
  let currentHeader = null;

  for (const row of rows) {
    if (!Array.isArray(row)) continue;

    const header = detectHeader(row);
    if (header) {
      currentHeader = header;
      continue;
    }

    for (let c = 0; c < row.length; c++) {
      const index = safeStr(row[c]).trim();
      if (!isDisciplineIndex(index)) continue;

      const name = safeStr(row[c + 1]).trim();
      if (!name || name.length < 3) break;

      let total = 0;
      let lectures = 0;
      let practice = 0;
      let labs = 0;
      let semesters;

      if (currentHeader) {
        total = toNum(row[currentHeader.total]);
        lectures = toNum(row[currentHeader.lectures]);
        practice = currentHeader.practice !== null ? toNum(row[currentHeader.practice]) : 0;
        labs = currentHeader.labs !== null ? toNum(row[currentHeader.labs]) : 0;

        if (currentHeader.semesters) {
          semesters = {};
          for (const k of Object.keys(currentHeader.semesters)) {
            semesters[k] = toNum(row[currentHeader.semesters[k]]);
          }
        }

        if (!total && currentHeader.semesters) {
          const semSum = sumSemesters(row, currentHeader.semesters);
          if (semSum) total = semSum;
        }
      }

      if (total === 0 && lectures === 0 && practice === 0 && labs === 0) {
        const fb = fallbackHoursByFixedColumns(row);
        total = fb.total;
        lectures = fb.lectures;
        practice = fb.practice;
        labs = fb.labs;
      }

      const controlForm = inferControlFormFromRow(row);
      const semesterLabel = buildSemesterLabel(semesters);

      disciplines.push({
        index,
        name,
        hours: { total, lectures, practice, labs },
        semesters: semesters || {},
        controlForm,
        semesterLabel,
      });

      break;
    }
  }

  return {
    meta: extractPlanMeta(rows),
    disciplines,
  };
}

module.exports = normalizePlan;