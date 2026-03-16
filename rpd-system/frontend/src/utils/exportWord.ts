import type { RpdDraft, ThematicPlanRow, WorkloadRow } from "../api/rpdDraft";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

type TemplateStudyWorkRow = {
  row_num: string;
  row_name: string;
  row_hours: string;
  row_result: string;
};

type TemplateThematicPlanRow = {
  tp_num: string;
  tp_title: string;
  tp_total: string;
  tp_lectures: string;
  tp_practice: string;
  tp_labs: string;
  tp_practicum: string;
  tp_self: string;
  tp_kind: "section" | "topic";
};

type TemplatePayload = {
  index: string;
  name: string;
  semesterLabel: string;
  controlForm: string;
  titlePage: RpdDraft["titlePage"];
  approval: RpdDraft["approval"];
  sections: {
    goals: string;
  } & RpdDraft["sections"];
  studyWorkRows: TemplateStudyWorkRow[];
  thematicPlanRows: TemplateThematicPlanRow[];
  thematicPlanTotal: string;
  contentSections: Array<{ CONTENT_TITLE: string; CONTENT_TEXT: string }>;
  seminarTopics: Array<{ SEMINAR_TITLE: string }>;
  labTopics: Array<{ LAB_TITLE: string }>;
};

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function normalizeText(value: unknown): string {
  return String(value ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

function splitLines(value: string): string[] {
  return normalizeText(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function splitParagraphs(value: string): string[] {
  return normalizeText(value)
    .split(/\n\s*\n/g)
    .map((block) => block.trim())
    .filter(Boolean);
}

function getErrorText(textValue: string): string {
  if (!textValue) return "Неизвестная ошибка";

  try {
    const parsed = JSON.parse(textValue);
    return parsed?.details || parsed?.error || textValue;
  } catch {
    return textValue;
  }
}

function getDraftBaseName(draft: RpdDraft): string {
  const index = text(draft.disciplineIndex) || "без_индекса";
  const name = text(draft.disciplineName) || "без_названия";
  return `РПД_${index}_${name}`;
}

function buildSemesterLabel(rows: WorkloadRow[]): string {
  const semesters = [...rows]
    .map((row) => num(row.semester))
    .filter((value) => value > 0)
    .sort((a, b) => a - b);

  if (!semesters.length) return "";
  if (semesters.length === 1) return `${semesters[0]} семестр`;
  return semesters.map((value) => `${value} семестр`).join(", ");
}

function buildStudyWorkRows(rows: WorkloadRow[]): TemplateStudyWorkRow[] {
  return [...rows]
    .sort((a, b) => num(a.semester) - num(b.semester))
    .map((row, index) => {
      const lectures = num(row.lectures);
      const practice = num(row.practice);
      const labs = num(row.labs);
      const selfStudy = num(row.selfStudy);
      const total = lectures + practice + labs + selfStudy;

      const parts = [
        lectures ? `лек. ${lectures}` : "",
        practice ? `практ. ${practice}` : "",
        labs ? `лаб. ${labs}` : "",
        selfStudy ? `сам. раб. ${selfStudy}` : "",
        text(row.controlForm) ? `контроль: ${text(row.controlForm)}` : "",
      ].filter(Boolean);

      return {
        row_num: String(index + 1),
        row_name: `${num(row.semester) || index + 1} семестр`,
        row_hours: String(total),
        row_result: parts.join(", "),
      };
    });
}

function getSectionTotals(rows: ThematicPlanRow[], sectionIndex: number) {
  const totals = {
    lectures: 0,
    practice: 0,
    labs: 0,
    selfStudy: 0,
  };

  for (let i = sectionIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.rowType === "section") break;

    totals.lectures += num(row.lectures);
    totals.practice += num(row.practice);
    totals.labs += num(row.labs);
    totals.selfStudy += num(row.selfStudy);
  }

  return totals;
}

function buildThematicPlanRows(rows: ThematicPlanRow[]): TemplateThematicPlanRow[] {
  const result: TemplateThematicPlanRow[] = [];
  let rowNum = 1;

  rows.forEach((row, index) => {
    const title = text(row.title);
    if (!title) return;

    if (row.rowType === "section") {
      const sectionTotals = getSectionTotals(rows, index);
      const total =
        sectionTotals.lectures +
        sectionTotals.practice +
        sectionTotals.labs +
        sectionTotals.selfStudy;

      result.push({
        tp_num: String(rowNum++),
        tp_title: title,
        tp_total: String(total),
        tp_lectures: String(sectionTotals.lectures),
        tp_practice: String(sectionTotals.practice),
        tp_labs: String(sectionTotals.labs),
        tp_practicum: "0",
        tp_self: String(sectionTotals.selfStudy),
        tp_kind: "section",
      });

      return;
    }

    const lectures = num(row.lectures);
    const practice = num(row.practice);
    const labs = num(row.labs);
    const selfStudy = num(row.selfStudy);
    const total = lectures + practice + labs + selfStudy;

    result.push({
      tp_num: String(rowNum++),
      tp_title: title,
      tp_total: String(total),
      tp_lectures: String(lectures),
      tp_practice: String(practice),
      tp_labs: String(labs),
      tp_practicum: "0",
      tp_self: String(selfStudy),
      tp_kind: "topic",
    });
  });

  return result;
}

function buildThematicPlanTotal(rows: TemplateThematicPlanRow[]): string {
  const topicRows = rows.filter((row) => row.tp_kind === "topic");
  const sourceRows = topicRows.length ? topicRows : rows.filter((row) => row.tp_kind === "section");

  const total = sourceRows.reduce((sum, row) => sum + num(row.tp_total), 0);
  return String(total || "");
}

function buildContentSections(raw: string): Array<{ CONTENT_TITLE: string; CONTENT_TEXT: string }> {
  return splitParagraphs(raw)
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
    .filter((item): item is { CONTENT_TITLE: string; CONTENT_TEXT: string } => Boolean(item));
}

function buildSeminarTopics(raw: string): Array<{ SEMINAR_TITLE: string }> {
  return splitLines(raw).map((line) => ({ SEMINAR_TITLE: line }));
}

function buildLabTopics(raw: string): Array<{ LAB_TITLE: string }> {
  return splitLines(raw).map((line) => ({ LAB_TITLE: line }));
}

function mapDraftToTemplatePayload(draft: RpdDraft): TemplatePayload {
  const studyWorkRows = buildStudyWorkRows(draft.workload ?? []);
  const thematicPlanRows = buildThematicPlanRows(draft.thematicPlan ?? []);
  const semesterLabel = text(draft.titlePage.semesterLabel) || buildSemesterLabel(draft.workload ?? []);
  const goals = [text(draft.goal), text(draft.tasks) ? `Задачи дисциплины:\n${text(draft.tasks)}` : ""]
    .filter(Boolean)
    .join("\n\n");

  return {
    index: text(draft.disciplineIndex),
    name: text(draft.disciplineName),
    semesterLabel,
    controlForm: text(draft.titlePage.controlForm),
    titlePage: {
      ...draft.titlePage,
      semesterLabel,
    },
    approval: {
      ...draft.approval,
    },
    sections: {
      ...draft.sections,
      goals,
      assessment: text(draft.sections.assessment),
      assessmentCurrentQuestions: text(draft.sections.assessmentCurrentQuestions),
      assessmentTestBank: text(draft.sections.assessmentTestBank),
    },
    studyWorkRows,
    thematicPlanRows,
    thematicPlanTotal: buildThematicPlanTotal(thematicPlanRows),
    contentSections: buildContentSections(draft.sections.content),
    seminarTopics: buildSeminarTopics(draft.sections.seminars),
    labTopics: buildLabTopics(draft.sections.labTopicsText),
  };
}

export async function requestTemplateDocxBlob(draft: RpdDraft): Promise<Blob> {
  const payload = mapDraftToTemplatePayload(draft);

  const res = await fetch(`${API_BASE}/api/rpd-docx/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(getErrorText(errorText));
  }

  return res.blob();
}

export async function exportDraftToWord(draft: RpdDraft): Promise<void> {
  const blob = await requestTemplateDocxBlob(draft);
  const fileName = `${getDraftBaseName(draft)}.docx`;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}