import type { Discipline } from "../types/discipline";

export type TopicRow = {
  id: string;
  title: string;
  hours: number;
};

export type WorkloadRow = {
  id: string;
  semester: number;
  lectures: number;
  practice: number;
  labs: number;
  selfStudy: number;
  controlForm: string;
};

export type ThematicPlanRow = {
  id: string;
  rowType: "section" | "topic";
  title: string;
  lectures: number;
  practice: number;
  labs: number;
  selfStudy: number;
};

export type DraftTitlePage = {
  faculty: string;
  department: string;
  direction: string;
  profile: string;
  qualification: string;
  form: string;
  year: string;
  semesterLabel: string;
  controlForm: string;
};

export type DraftApproval = {
  approvedRole: string;
  approvedBy: string;
  approveDate: string;
  developerRole: string;
  developerName: string;
  agreedRole: string;
  agreedBy: string;
  agreedDate: string;
};

export type DraftSections = {
  goalsCompetencies: string;
  place: string;
  structure: string;
  content: string;
  seminars: string;
  labTopicsText: string;
  courseWork: string;
  normDocs: string;
  mainLit: string;
  addLit: string;
  eRes: string;
  software: string;
  databases: string;
  material: string;
  methods: string;
  methodsTeacher: string;
  methodsStudent: string;
  fos: string;
  fosCompetencies: string;
  control: string;
  controlConditions: string;
  grading: string;
  assessment: string;
  assessmentCurrentQuestions: string;
  assessmentTestBank: string;
};

export type RpdDraft = {
  disciplineIndex: string;
  disciplineName: string;
  createdAt: string;
  updatedAt: string;

  goal: string;
  tasks: string;

  titlePage: DraftTitlePage;
  approval: DraftApproval;
  sections: DraftSections;

  workload: WorkloadRow[];
  thematicPlan: ThematicPlanRow[];
};

const keyOf = (index: string) => `rpd:draft:${index}`;

const TITLE_PAGE_FIELDS: Array<keyof DraftTitlePage> = [
  "faculty",
  "department",
  "direction",
  "profile",
  "qualification",
  "form",
  "year",
  "semesterLabel",
  "controlForm",
];

const APPROVAL_FIELDS: Array<keyof DraftApproval> = [
  "approvedRole",
  "approvedBy",
  "approveDate",
  "developerRole",
  "developerName",
  "agreedRole",
  "agreedBy",
  "agreedDate",
];

const SECTION_FIELDS: Array<keyof DraftSections> = [
  "goalsCompetencies",
  "place",
  "structure",
  "content",
  "seminars",
  "labTopicsText",
  "courseWork",
  "normDocs",
  "mainLit",
  "addLit",
  "eRes",
  "software",
  "databases",
  "material",
  "methods",
  "methodsTeacher",
  "methodsStudent",
  "fos",
  "fosCompetencies",
  "control",
  "controlConditions",
  "grading",
  "assessment",
  "assessmentCurrentQuestions",
  "assessmentTestBank",
];

export function createEmptyTitlePage(): DraftTitlePage {
  return {
    faculty: "",
    department: "",
    direction: "",
    profile: "",
    qualification: "",
    form: "",
    year: "",
    semesterLabel: "",
    controlForm: "",
  };
}

export function createEmptyApproval(): DraftApproval {
  return {
    approvedRole: "",
    approvedBy: "",
    approveDate: "",
    developerRole: "",
    developerName: "",
    agreedRole: "",
    agreedBy: "",
    agreedDate: "",
  };
}

export function createEmptySections(): DraftSections {
  return {
    goalsCompetencies: "",
    place: "",
    structure: "",
    content: "",
    seminars: "",
    labTopicsText: "",
    courseWork: "",
    normDocs: "",
    mainLit: "",
    addLit: "",
    eRes: "",
    software: "",
    databases: "",
    material: "",
    methods: "",
    methodsTeacher: "",
    methodsStudent: "",
    fos: "",
    fosCompetencies: "",
    control: "",
    controlConditions: "",
    grading: "",
    assessment: "",
    assessmentCurrentQuestions: "",
    assessmentTestBank: "",
  };
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown): string {
  return String(value ?? "");
}

function createTitlePageFromDiscipline(d?: Discipline): DraftTitlePage {
  const src = (d ?? {}) as Record<string, unknown>;

  return {
    faculty: text(src.faculty),
    department: text(src.department),
    direction: text(src.direction),
    profile: text(src.profile),
    qualification: text(src.qualification),
    form: text(src.form),
    year: text(src.year),
    semesterLabel: text(src.semesterLabel),
    controlForm: text(src.controlForm),
  };
}

export function newId(): string {
  // @ts-ignore
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    // @ts-ignore
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function selfStudyFromHours(total: number, lectures: number, practice: number, labs: number): number {
  return Math.max(0, num(total) - num(lectures) - num(practice) - num(labs));
}

function parseSemesterNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.trunc(value);
  }

  const raw = String(value ?? "").trim();
  if (!raw) return null;

  const match = raw.match(/(\d+)/);
  if (!match) return null;

  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

function extractSemesterNumbersFromDiscipline(d?: Discipline): number[] {
  const sems = d?.semesters;
  if (!sems || typeof sems !== "object") {
    const fallback = parseSemesterNumber(d?.semester);
    return fallback ? [fallback] : [];
  }

  const nums = Object.entries(sems)
    .filter(([, value]) => num(value) > 0)
    .map(([key]) => parseSemesterNumber(key))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);

  if (nums.length) return nums;

  const fallback = parseSemesterNumber(d?.semester);
  return fallback ? [fallback] : [];
}

function buildDefaultWorkload(d?: Discipline): WorkloadRow[] {
  const semesterNumbers = extractSemesterNumbersFromDiscipline(d);
  const hours = (d?.hours ?? {}) as Record<string, unknown>;

  const lectures = num(hours.lectures);
  const practice = num(hours.practice);
  const labs = num(hours.labs);
  const total = num(hours.total);
  const selfStudy = selfStudyFromHours(total, lectures, practice, labs);

  if (semesterNumbers.length <= 1) {
    return [
      {
        id: newId(),
        semester: semesterNumbers[0] ?? 1,
        lectures,
        practice,
        labs,
        selfStudy,
        controlForm: String((d as Record<string, unknown> | undefined)?.controlForm ?? ""),
      },
    ];
  }

  return semesterNumbers.map((semester) => ({
    id: newId(),
    semester,
    lectures: 0,
    practice: 0,
    labs: 0,
    selfStudy: 0,
    controlForm: "",
  }));
}

function normalizeSemesterWorkloadRows(rows: unknown): WorkloadRow[] {
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => {
      const r = (row ?? {}) as Record<string, unknown>;
      const semester = parseSemesterNumber(r.semester);
      if (!semester) return null;

      return {
        id: String(r.id ?? newId()),
        semester,
        lectures: num(r.lectures),
        practice: num(r.practice),
        labs: num(r.labs),
        selfStudy: num(r.selfStudy),
        controlForm: String(r.controlForm ?? ""),
      } satisfies WorkloadRow;
    })
    .filter((row): row is WorkloadRow => row !== null)
    .sort((a, b) => a.semester - b.semester);
}

function convertLegacyWorkloadRows(rows: unknown, d?: Discipline): WorkloadRow[] {
  if (!Array.isArray(rows)) return buildDefaultWorkload(d);

  const totals = rows.reduce(
    (acc, row) => {
      const r = (row ?? {}) as Record<string, unknown>;
      acc.lectures += num(r.lectures);
      acc.practice += num(r.practice);
      acc.labs += num(r.labs);
      acc.selfStudy += num(r.selfStudy);
      return acc;
    },
    { lectures: 0, practice: 0, labs: 0, selfStudy: 0 }
  );

  const semester = extractSemesterNumbersFromDiscipline(d)[0] ?? 1;

  return [
    {
      id: newId(),
      semester,
      lectures: totals.lectures,
      practice: totals.practice,
      labs: totals.labs,
      selfStudy: totals.selfStudy,
      controlForm: String((d as Record<string, unknown> | undefined)?.controlForm ?? ""),
    },
  ];
}

function normalizeWorkloadRows(rows: unknown, discipline?: Discipline): WorkloadRow[] {
  if (!Array.isArray(rows) || rows.length === 0) {
    return buildDefaultWorkload(discipline);
  }

  const hasSemesterShape = rows.some((row) => {
    const r = (row ?? {}) as Record<string, unknown>;
    return r.semester !== undefined || r.controlForm !== undefined;
  });

  const normalized = hasSemesterShape
    ? normalizeSemesterWorkloadRows(rows)
    : convertLegacyWorkloadRows(rows, discipline);

  return normalized.length ? normalized : buildDefaultWorkload(discipline);
}

function normalizeThematicPlanRows(rows: unknown): ThematicPlanRow[] {
  if (!Array.isArray(rows)) return [];

  return rows.map((row) => {
    const r = (row ?? {}) as Record<string, unknown>;
    const rowType = r.rowType === "section" ? "section" : "topic";

    return {
      id: String(r.id ?? newId()),
      rowType,
      title: String(r.title ?? ""),
      lectures: rowType === "topic" ? num(r.lectures) : 0,
      practice: rowType === "topic" ? num(r.practice) : 0,
      labs: rowType === "topic" ? num(r.labs) : 0,
      selfStudy: rowType === "topic" ? num(r.selfStudy) : 0,
    };
  });
}

function pickTextObject<T extends Record<string, string>>(
  raw: unknown,
  fields: Array<keyof T>,
  fallback: T
): T {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result = { ...fallback } as T;

  for (const field of fields) {
    const key = String(field);
    result[field] = text(source[key]) as T[keyof T];
  }

  return result;
}

function fromLegacyDraft(raw: Record<string, unknown>, d?: Discipline): RpdDraft {
  const now = new Date().toISOString();

  const lectures = Array.isArray(raw.lectures) ? raw.lectures : [];
  const practice = Array.isArray(raw.practice) ? raw.practice : [];
  const labs = Array.isArray(raw.labs) ? raw.labs : [];

  const thematicPlan: ThematicPlanRow[] = [];

  if (lectures.length) {
    thematicPlan.push({
      id: newId(),
      rowType: "section",
      title: "Темы лекций",
      lectures: 0,
      practice: 0,
      labs: 0,
      selfStudy: 0,
    });
    for (const row of lectures as Array<Record<string, unknown>>) {
      thematicPlan.push({
        id: String(row.id ?? newId()),
        rowType: "topic",
        title: String(row.title ?? ""),
        lectures: num(row.hours),
        practice: 0,
        labs: 0,
        selfStudy: 0,
      });
    }
  }

  if (practice.length) {
    thematicPlan.push({
      id: newId(),
      rowType: "section",
      title: "Практические занятия",
      lectures: 0,
      practice: 0,
      labs: 0,
      selfStudy: 0,
    });
    for (const row of practice as Array<Record<string, unknown>>) {
      thematicPlan.push({
        id: String(row.id ?? newId()),
        rowType: "topic",
        title: String(row.title ?? ""),
        lectures: 0,
        practice: num(row.hours),
        labs: 0,
        selfStudy: 0,
      });
    }
  }

  if (labs.length) {
    thematicPlan.push({
      id: newId(),
      rowType: "section",
      title: "Лабораторные работы",
      lectures: 0,
      practice: 0,
      labs: 0,
      selfStudy: 0,
    });
    for (const row of labs as Array<Record<string, unknown>>) {
      thematicPlan.push({
        id: String(row.id ?? newId()),
        rowType: "topic",
        title: String(row.title ?? ""),
        lectures: 0,
        practice: 0,
        labs: num(row.hours),
        selfStudy: 0,
      });
    }
  }

  const base = createDraftFromDiscipline(
    d ??
      ({
        index: String(raw.disciplineIndex ?? ""),
        name: String(raw.disciplineName ?? ""),
        hours: {},
      } as Discipline)
  );

  return {
    ...base,
    createdAt: String(raw.createdAt ?? now),
    updatedAt: String(raw.updatedAt ?? now),
    goal: String(raw.goal ?? ""),
    tasks: String(raw.tasks ?? ""),
    thematicPlan,
  };
}

export function normalizeDraft(raw: unknown, discipline?: Discipline): RpdDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  if (Array.isArray(r.workload) || Array.isArray(r.thematicPlan)) {
    const base = createDraftFromDiscipline(
      discipline ??
        ({
          index: String(r.disciplineIndex ?? ""),
          name: String(r.disciplineName ?? ""),
          hours: {},
        } as Discipline)
    );

    const titlePage = pickTextObject<DraftTitlePage>(r.titlePage, TITLE_PAGE_FIELDS, base.titlePage);
    for (const field of TITLE_PAGE_FIELDS) {
      if (!titlePage[field]) {
        titlePage[field] = base.titlePage[field];
      }
    }

    const approval = pickTextObject<DraftApproval>(r.approval, APPROVAL_FIELDS, base.approval);
    const sections = pickTextObject<DraftSections>(r.sections, SECTION_FIELDS, base.sections);

    if (!titlePage.controlForm) {
      titlePage.controlForm = text(r.controlForm);
    }

    return {
      ...base,
      createdAt: String(r.createdAt ?? base.createdAt),
      updatedAt: String(r.updatedAt ?? base.updatedAt),
      goal: String(r.goal ?? ""),
      tasks: String(r.tasks ?? ""),
      titlePage,
      approval,
      sections,
      workload: normalizeWorkloadRows(r.workload, discipline),
      thematicPlan: normalizeThematicPlanRows(r.thematicPlan),
    };
  }

  if (Array.isArray(r.lectures) || Array.isArray(r.practice) || Array.isArray(r.labs)) {
    return fromLegacyDraft(r, discipline);
  }

  return null;
}

export function loadDraft(index: string, discipline?: Discipline): RpdDraft | null {
  const raw = localStorage.getItem(keyOf(index));
  if (!raw) return null;

  try {
    return normalizeDraft(JSON.parse(raw), discipline);
  } catch {
    return null;
  }
}

export function saveDraft(draft: RpdDraft) {
  localStorage.setItem(
    keyOf(draft.disciplineIndex),
    JSON.stringify({
      ...draft,
      updatedAt: new Date().toISOString(),
    })
  );
}

export function deleteDraft(index: string) {
  localStorage.removeItem(keyOf(index));
}

export function createDraftFromDiscipline(d: Discipline): RpdDraft {
  const idx = String((d as Record<string, unknown>).index ?? "");
  const name = String((d as Record<string, unknown>).name ?? "");
  const now = new Date().toISOString();

  return {
    disciplineIndex: idx,
    disciplineName: name,
    createdAt: now,
    updatedAt: now,
    goal: "",
    tasks: "",
    titlePage: createTitlePageFromDiscipline(d),
    approval: createEmptyApproval(),
    sections: createEmptySections(),
    workload: buildDefaultWorkload(d),
    thematicPlan: [
      {
        id: newId(),
        rowType: "section",
        title: "Раздел 1",
        lectures: 0,
        practice: 0,
        labs: 0,
        selfStudy: 0,
      },
      {
        id: newId(),
        rowType: "topic",
        title: "",
        lectures: 0,
        practice: 0,
        labs: 0,
        selfStudy: 0,
      },
    ],
  };
}