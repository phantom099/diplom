const express = require("express");
const fs = require("fs");
const path = require("path");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");

const router = express.Router();

const TEMPLATE_PATH = path.resolve(__dirname, "../../templates/rpd-template.docx");

function s(value) {
  return String(value ?? "").trim();
}

function n(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function nl(value) {
  return s(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function splitLines(value) {
  return nl(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function splitParagraphs(value) {
  return nl(value)
    .split(/\n\s*\n/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const text = s(value);
    if (text) return text;
  }
  return "";
}

function normalizeControlForm(value) {
  const v = s(value).toLowerCase();

  if (!v) return "";
  if (v.includes("экзам")) return "экзамен";
  if (v.includes("диф")) return "дифзачёт";
  if (v.includes("зач")) return "зачёт";

  return v;
}

function inferControlForm(draft) {
  const explicit = normalizeControlForm(
    firstNonEmpty(
      draft?.controlForm,
      draft?.titlePage?.controlForm,
      draft?.sections?.controlForm
    )
  );

  if (explicit) return explicit;
  return "зачёт";
}

function buildControlConditions(controlForm) {
  const form = normalizeControlForm(controlForm);

  if (form === "экзамен") {
    return "Экзамен принимается при выполнении обучающимся предусмотренных видов учебной работы, выполнении и защите лабораторных работ, выполнении заданий для самостоятельной работы и получении положительных результатов текущего контроля. Итоговая оценка определяется по результатам экзамена и работы в течение семестра.";
  }

  if (form === "дифзачёт") {
    return "Дифференцированный зачёт выставляется обучающемуся при выполнении предусмотренных видов учебной работы, выполнении и защите лабораторных работ, выполнении заданий для самостоятельной работы и получении положительных результатов текущего контроля. Итоговая оценка определяется по суммарным результатам освоения дисциплины.";
  }

  return "Зачёт выставляется обучающемуся при выполнении предусмотренных видов учебной работы, выполнении и защите лабораторных работ, выполнении заданий для самостоятельной работы и получении положительных результатов текущего контроля.";
}

function parseDeveloper(raw) {
  const text = nl(raw);

  if (!text) {
    return {
      role: "",
      name: "",
    };
  }

  const lines = splitLines(text);
  if (lines.length >= 2) {
    return {
      role: lines[0],
      name: lines.slice(1).join(" "),
    };
  }

  const oneLine = lines[0] || "";
  const commaPos = oneLine.lastIndexOf(",");
  if (commaPos > 0 && commaPos < oneLine.length - 1) {
    return {
      role: s(oneLine.slice(0, commaPos)),
      name: s(oneLine.slice(commaPos + 1)),
    };
  }

  return {
    role: oneLine,
    name: "",
  };
}

function normalizeDashLine(line) {
  return String(line ?? "")
    .replace(/[–—]/g, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function parseLegacyCompetencyLines(raw) {
  const lines = splitLines(raw).filter((line) => line.includes("|"));

  return lines
    .map((line) => {
      const parts = line
        .split("|")
        .map((part) => part.trim())
        .filter(Boolean);

      if (parts.length < 2) return null;

      return {
        code: parts[0],
        indicators: [parts.slice(1).join(" | ")],
      };
    })
    .filter(Boolean);
}

function parseReadableCompetencyBlocks(raw) {
  const lines = splitLines(raw).map(normalizeDashLine);

  const result = [];
  let current = null;

  const pushCurrent = () => {
    if (!current) return;

    const code = s(current.code);
    const indicators = Array.isArray(current.indicators)
      ? current.indicators.map((item) => s(item)).filter(Boolean)
      : [];

    if (code || indicators.length) {
      result.push({
        code,
        indicators,
      });
    }

    current = null;
  };

  for (const line of lines) {
    const competencyMatch = line.match(/^((?:УК|ОПК|ПК)-\d+)\s*[—-]\s*(.+)$/i);
    if (competencyMatch) {
      pushCurrent();
      current = {
        code: `${competencyMatch[1]} — ${s(competencyMatch[2])}`,
        indicators: [],
      };
      continue;
    }

    const indicatorMatch = line.match(/^((?:ИУК|ИОПК|ИПК)-\d+(?:\.\d+)?)\s*[—-]\s*(.+)$/i);
    if (indicatorMatch) {
      if (!current) {
        current = {
          code: "",
          indicators: [],
        };
      }

      current.indicators.push(`${indicatorMatch[1]} — ${s(indicatorMatch[2])}`);
      continue;
    }

    if (!current) {
      continue;
    }

    if (current.indicators.length > 0) {
      current.indicators[current.indicators.length - 1] =
        `${current.indicators[current.indicators.length - 1]} ${line}`.trim();
    } else {
      current.code = `${current.code} ${line}`.trim();
    }
  }

  pushCurrent();

  return result;
}

function parseCompetencyBlocks(raw) {
  const legacy = parseLegacyCompetencyLines(raw);
  if (legacy.length > 0) {
    return legacy;
  }

  return parseReadableCompetencyBlocks(raw);
}

function parseGoalCompetencies(raw) {
  return parseCompetencyBlocks(raw).map((item) => ({
    goal_competency_code: s(item.code),
    goal_competency_indicator: item.indicators.map((x) => s(x)).filter(Boolean).join("\n"),
  }));
}

function parseFosCompetencies(raw) {
  return parseCompetencyBlocks(raw).map((item) => ({
    fos_competency_code: s(item.code),
    fos_competency_indicators: item.indicators.map((x) => s(x)).filter(Boolean).join("\n"),
  }));
}

function buildStudyWorkRows(workloadRows) {
  if (!Array.isArray(workloadRows) || workloadRows.length === 0) {
    return [];
  }

  return workloadRows.map((row, index) => ({
    row_num: String(index + 1),
    row_name: s(row?.name),
    row_hours: s(firstNonEmpty(row?.row_hours, row?.hours, row?.total)),
    row_result: s(firstNonEmpty(row?.row_result, row?.result)),
  }));
}

function inferThematicKind(row) {
  const explicit = s(row?.tp_kind || row?.rowType).toLowerCase();
  if (explicit === "section" || explicit === "topic") {
    return explicit;
  }

  const section = s(row?.section);
  const topic = s(row?.topic);
  const title = s(row?.tp_title || row?.title);

  if (section && !topic) return "section";
  if (topic) return "topic";
  if (title && /^раздел\b/i.test(title)) return "section";
  return "topic";
}

function buildThematicPlanRows(thematicRows) {
  if (!Array.isArray(thematicRows) || thematicRows.length === 0) {
    return [];
  }

  return thematicRows
    .map((row, index) => {
      const kind = inferThematicKind(row);

      const lectures = n(row?.tp_lectures ?? row?.lectures);
      const practice = n(row?.tp_practice ?? row?.practice);
      const labs = n(row?.tp_labs ?? row?.labs);
      const practicum = n(row?.tp_practicum ?? row?.practicum);
      const self = n(row?.tp_self ?? row?.self);

      const total =
        n(row?.tp_total ?? row?.total) ||
        lectures + practice + labs + practicum + self;

      const title = firstNonEmpty(
        row?.tp_title,
        row?.title,
        kind === "section" ? row?.section : row?.topic,
        [s(row?.section), s(row?.topic)].filter(Boolean).join(" — ")
      );

      if (!title) return null;

      return {
        tp_num: firstNonEmpty(row?.tp_num, index + 1),
        tp_title: title,
        tp_total: String(total),
        tp_lectures: String(lectures),
        tp_practice: String(practice),
        tp_labs: String(labs),
        tp_practicum: String(practicum),
        tp_self: String(self),
        tp_kind: kind,
      };
    })
    .filter(Boolean);
}

function buildThematicPlanTotals(thematicRows) {
  if (!Array.isArray(thematicRows) || thematicRows.length === 0) {
    return {
      all: "",
      lectures: "",
      practice: "",
      labs: "",
      practicum: "",
      self: "",
    };
  }

  const topicRows = thematicRows.filter(
    (row) => s(row?.tp_kind).toLowerCase() === "topic"
  );

  const sectionRows = thematicRows.filter(
    (row) => s(row?.tp_kind).toLowerCase() === "section"
  );

  const rowsForTotals =
    topicRows.length > 0
      ? topicRows
      : sectionRows.length > 0
      ? sectionRows
      : thematicRows;

  const totals = rowsForTotals.reduce(
    (acc, row) => {
      acc.all += n(row?.tp_total);
      acc.lectures += n(row?.tp_lectures);
      acc.practice += n(row?.tp_practice);
      acc.labs += n(row?.tp_labs);
      acc.practicum += n(row?.tp_practicum);
      acc.self += n(row?.tp_self);
      return acc;
    },
    {
      all: 0,
      lectures: 0,
      practice: 0,
      labs: 0,
      practicum: 0,
      self: 0,
    }
  );

  return {
    all: String(totals.all || ""),
    lectures: String(totals.lectures || ""),
    practice: String(totals.practice || ""),
    labs: String(totals.labs || ""),
    practicum: String(totals.practicum || ""),
    self: String(totals.self || ""),
  };
}

function buildContentSections(raw, preparedRows) {
  if (Array.isArray(preparedRows) && preparedRows.length > 0) {
    return preparedRows
      .map((row) => ({
        CONTENT_TITLE: s(row?.CONTENT_TITLE),
        CONTENT_TEXT: s(row?.CONTENT_TEXT),
      }))
      .filter((row) => row.CONTENT_TITLE || row.CONTENT_TEXT);
  }

  const paragraphs = splitParagraphs(raw);

  return paragraphs
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      if (!lines.length) return null;

      return {
        CONTENT_TITLE: lines[0],
        CONTENT_TEXT: lines.slice(1).join("\n"),
      };
    })
    .filter(Boolean);
}

function buildSeminarTopics(raw, preparedRows, practiceRows) {
  if (Array.isArray(preparedRows) && preparedRows.length > 0) {
    return preparedRows
      .map((row) => ({
        SEMINAR_TITLE: s(row?.SEMINAR_TITLE),
      }))
      .filter((row) => row.SEMINAR_TITLE);
  }

  if (Array.isArray(practiceRows) && practiceRows.length > 0) {
    const mapped = practiceRows
      .map((row, index) => {
        const topic = s(row?.topic);
        if (!topic) return null;

        return {
          SEMINAR_TITLE: `Семинар ${index + 1}. ${topic}`,
        };
      })
      .filter(Boolean);

    if (mapped.length > 0) return mapped;
  }

  return splitLines(raw).map((line) => ({
    SEMINAR_TITLE: line,
  }));
}

function buildLabTopics(preparedRows, labRows) {
  if (Array.isArray(preparedRows) && preparedRows.length > 0) {
    return preparedRows
      .map((row) => ({
        LAB_TITLE: s(row?.LAB_TITLE),
      }))
      .filter((row) => row.LAB_TITLE);
  }

  if (!Array.isArray(labRows) || labRows.length === 0) {
    return [];
  }

  return labRows
    .map((row, index) => {
      const topic = s(row?.topic);
      if (!topic) return null;

      return {
        LAB_TITLE: `Лабораторная работа ${index + 1}. ${topic}`,
      };
    })
    .filter(Boolean);
}

function buildCourseWork(value) {
  const text = s(value);
  if (!text) return "Не предусмотрено";

  const lowered = text.toLowerCase();
  if (
    lowered.includes("заглушка") ||
    lowered.includes("должно как минимум") ||
    lowered.includes("глянь учебный план")
  ) {
    return "Не предусмотрено";
  }

  return text;
}

function loadTemplateBinary() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(
      `Шаблон не найден по пути: ${TEMPLATE_PATH}. Положи туда зафиксированный Word-шаблон под именем rpd-template.docx`
    );
  }

  return fs.readFileSync(TEMPLATE_PATH, "binary");
}

function renderDocx(data) {
  let zip;
  try {
    zip = new PizZip(loadTemplateBinary());
  } catch (error) {
    throw new Error(
      `Не удалось открыть DOCX-шаблон. Проверь, что backend/templates/rpd-template.docx — настоящий .docx. ${
        error?.message || String(error)
      }`
    );
  }

  let doc;
  try {
    doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => "",
      delimiters: {
        start: "[[",
        end: "]]",
      },
    });
  } catch (error) {
    const details =
      error?.properties?.errors
        ?.map((e) => e?.properties?.explanation || e?.properties?.id || e?.message)
        ?.join("\n") || error?.message || String(error);

    throw new Error(`Не удалось инициализировать шаблон DOCX:\n${details}`);
  }

  try {
    doc.render(data);
  } catch (error) {
    const details =
      error?.properties?.errors
        ?.map((e) => e?.properties?.explanation || e?.properties?.id || e?.message)
        ?.join("\n") || error?.message || String(error);

    throw new Error(`Ошибка подстановки данных в шаблон:\n${details}`);
  }

  try {
    return doc.getZip().generate({
      type: "nodebuffer",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  } catch (error) {
    throw new Error(`Не удалось собрать итоговый DOCX: ${error?.message || String(error)}`);
  }
}

function buildTemplateData(draft) {
  const titlePage = draft?.titlePage ?? {};
  const approval = draft?.approval ?? {};
  const sections = draft?.sections ?? {};
  const tables = draft?.tables ?? {};

  const developer = parseDeveloper(
    firstNonEmpty(
      approval?.developer,
      approval?.developers
    )
  );

  const controlForm = inferControlForm(draft);

  const goalsCompetencies =
    Array.isArray(draft?.goalsCompetencies) && draft.goalsCompetencies.length > 0
      ? draft.goalsCompetencies
      : parseGoalCompetencies(sections.goalsCompetencies || "");

  const fosCompetencies =
    Array.isArray(draft?.fosCompetencies) && draft.fosCompetencies.length > 0
      ? draft.fosCompetencies
      : parseFosCompetencies(sections.fosCompetencies || "");

  const studyWorkRows =
    Array.isArray(draft?.studyWorkRows) && draft.studyWorkRows.length > 0
      ? draft.studyWorkRows
      : buildStudyWorkRows(tables.workload);

  const thematicPlanRows =
    Array.isArray(draft?.thematicPlanRows) && draft.thematicPlanRows.length > 0
      ? buildThematicPlanRows(draft.thematicPlanRows)
      : buildThematicPlanRows(tables.thematicPlan);

  const computedThematicTotals = buildThematicPlanTotals(thematicPlanRows);
  const thematicTotals = {
    all: firstNonEmpty(draft?.thematicPlanTotal, computedThematicTotals.all),
    lectures: computedThematicTotals.lectures,
    practice: computedThematicTotals.practice,
    labs: computedThematicTotals.labs,
    practicum: computedThematicTotals.practicum,
    self: computedThematicTotals.self,
  };

  const contentSections = buildContentSections(
    sections.content,
    Array.isArray(draft?.contentSections) ? draft.contentSections : []
  );

  const seminarTopics = buildSeminarTopics(
    sections.seminars,
    Array.isArray(draft?.seminarTopics) ? draft.seminarTopics : [],
    draft?.practice
  );

  const labTopics = buildLabTopics(
    Array.isArray(draft?.labTopics) ? draft.labTopics : [],
    draft?.labs
  );

  return {
    FACULTY: s(titlePage.faculty),
    DEPARTMENT: firstNonEmpty(titlePage.department, draft?.department),
    DISCIPLINE_CODE: firstNonEmpty(draft?.disciplineCode, draft?.index),
    DISCIPLINE_NAME: s(draft?.name),
    DIRECTION: s(titlePage.direction),
    PROFILE: s(titlePage.profile),
    QUALIFICATION: s(titlePage.qualification),
    FORM: s(titlePage.form),
    YEAR: s(titlePage.year),

    APPROVED_ROLE: firstNonEmpty(approval?.approvedRole, "Декан факультета машиностроения"),
    APPROVE_DATE: s(approval?.approveDate),
    APPROVED_BY: s(approval?.approvedBy),

    DEVELOPER_ROLE: firstNonEmpty(approval?.developerRole, developer.role),
    DEVELOPER_NAME: firstNonEmpty(approval?.developerName, developer.name),

    AGREED_ROLE: firstNonEmpty(approval?.agreedRole),
    AGREED_BY: firstNonEmpty(approval?.agreedBy),
    AGREED_DATE: firstNonEmpty(approval?.agreedDate),

    GOALS: nl(sections.goals),
    goalsCompetencies,

    PLACE: nl(sections.place),

    STRUCTURE: nl(sections.structure),
    semester_label: firstNonEmpty(
      draft?.semesterLabel,
      titlePage?.semesterLabel,
      draft?.semester,
      ""
    ),
    studyWorkRows,

    thematicPlanRows,
    THEMATIC_PLAN_TOTAL_ALL: thematicTotals.all,
    THEMATIC_PLAN_TOTAL_LECTURES: thematicTotals.lectures,
    THEMATIC_PLAN_TOTAL_PRACTICE: thematicTotals.practice,
    THEMATIC_PLAN_TOTAL_LABS: thematicTotals.labs,
    THEMATIC_PLAN_TOTAL_PRACTICUM: thematicTotals.practicum,
    THEMATIC_PLAN_TOTAL_SELF: thematicTotals.self,

    contentSections,
    seminarTopics,
    labTopics,

    COURSE_WORK: buildCourseWork(sections.courseWork),

    NORM_DOCS: nl(sections.normDocs),
    MAIN_LIT: nl(sections.mainLit),
    ADD_LIT: nl(sections.addLit),
    E_RES: nl(sections.eRes),
    SOFTWARE: nl(sections.software),
    DATABASES: nl(sections.databases),

    MATERIAL: nl(sections.material),

    METHODS: nl(sections.methods),
    METHODS_TEACHER: nl(sections.methodsTeacher),
    METHODS_STUDENT: nl(sections.methodsStudent),

    FOS: nl(sections.fos),
    fosCompetencies,

    CONTROL: nl(sections.control),
    CONTROL_FORM: controlForm,
    CONTROL_CONDITIONS: firstNonEmpty(
      sections.controlConditions,
      draft?.controlConditions,
      buildControlConditions(controlForm)
    ),

    GRADING: nl(sections.grading),
    ASSESSMENT: nl(sections.assessment),
    ASSESSMENT_CURRENT_QUESTIONS: nl(sections.assessmentCurrentQuestions),
    ASSESSMENT_TEST_BANK: nl(sections.assessmentTestBank),
  };
}

router.post("/rpd-docx/export", async (req, res) => {
  try {
    const draft = req.body;

    if (!draft || typeof draft !== "object") {
      return res.status(400).json({ error: "Тело запроса пустое или некорректное" });
    }

    if (!s(draft.index)) {
      return res.status(400).json({ error: "Отсутствует индекс дисциплины" });
    }

    if (!s(draft.name)) {
      return res.status(400).json({ error: "Отсутствует название дисциплины" });
    }

    const data = buildTemplateData(draft);
    const buffer = renderDocx(data);

    const fileName = encodeURIComponent(`РПД_${s(draft.index)}_${s(draft.name)}.docx`);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${fileName}`);

    return res.send(buffer);
  } catch (error) {
    console.error("DOCX export error:", error);
    return res.status(500).json({
      error: "Не удалось сформировать DOCX",
      details: error?.message || String(error),
    });
  }
});

module.exports = router;