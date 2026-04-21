import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useParams } from "react-router-dom";
import { getDisciplines } from "../../api/disciplines";
import {
  getCurrentRpdRecord,
  getPreviousRpdRecord,
  saveRpdRecord,
} from "../../api/rpdRecords";
import type { Discipline } from "../../types/discipline";
import WorkloadTable from "../../components/WorkloadTable";
import ThematicPlanTable from "../../components/ThematicPlanTable";
import { exportDraftToWord } from "../../utils/exportWord";
import {
  competencyItems,
  findCompetencyByCode,
} from "../../data/competencyPool";

import {
  createDraftFromDiscipline,
  createEmptyApproval,
  createEmptySections,
  createEmptyTitlePage,
  loadDraft,
  saveDraft,
  type DraftApproval,
  type DraftSections,
  type DraftTitlePage,
  type RpdDraft,
  type ThematicPlanRow,
  type WorkloadRow,
} from "../../api/rpdDraft";

type ControlTemplate = Pick<
  DraftSections,
  "control" | "controlConditions" | "grading" | "assessment"
>;

function num(x: unknown) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function normalizeControlForm(value: string) {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();
}

function getControlTemplate(controlForm: string): ControlTemplate | null {
  const form = normalizeControlForm(controlForm);

  if (!form) return null;

  if (form.includes("экзам")) {
    return {
      control:
        "Текущий контроль успеваемости обучающихся осуществляется в ходе контактной работы и самостоятельной работы обучающихся. Используются устный опрос, проверка выполненных заданий, проверка лабораторных работ, тестирование и иные формы контроля, предусмотренные рабочей программой дисциплины.",
      controlConditions:
        "К промежуточной аттестации в форме экзамена допускается обучающийся, выполнивший предусмотренные рабочей программой виды учебной работы, в том числе задания текущего контроля, задания для самостоятельной работы, а также лабораторные и/или практические работы при их наличии. При наличии значительного объема невыполненных работ обучающийся к экзамену не допускается до устранения задолженности в порядке, установленном образовательной организацией.",
      grading:
        "Оценка «отлично» выставляется обучающемуся, который демонстрирует системные и глубокие знания по дисциплине, уверенно владеет понятийным аппаратом, умеет применять знания при решении практических и теоретических задач, дает полные и логически выстроенные ответы без существенных ошибок.\n\nОценка «хорошо» выставляется обучающемуся, который в целом освоил материал дисциплины, правильно излагает основные положения, умеет применять знания на практике, но допускает отдельные неточности или неполноту в ответах.\n\nОценка «удовлетворительно» выставляется обучающемуся, который усвоил только основные положения дисциплины, испытывает затруднения при аргументации и применении знаний, допускает ошибки, но в целом понимает базовое содержание дисциплины.\n\nОценка «неудовлетворительно» выставляется обучающемуся, который не освоил основные положения дисциплины, допускает существенные ошибки, не может связно раскрыть вопросы билета и применять знания при решении задач.",
      assessment:
        "Промежуточная аттестация проводится в форме экзамена. Итоговая оценка определяется по результатам экзамена с учетом результатов работы обучающегося в течение семестра, если это предусмотрено рабочей программой дисциплины.",
    };
  }

  if (form.includes("диф") || form.includes("дифф")) {
    return {
      control:
        "Текущий контроль успеваемости обучающихся осуществляется в ходе контактной работы и самостоятельной работы обучающихся. Используются устный опрос, проверка выполненных заданий, проверка лабораторных и практических работ, тестирование и иные формы контроля, предусмотренные рабочей программой дисциплины.",
      controlConditions:
        "К промежуточной аттестации в форме дифференцированного зачета допускается обучающийся, выполнивший предусмотренные рабочей программой виды учебной работы, задания текущего контроля, задания для самостоятельной работы, а также лабораторные и/или практические работы при их наличии.",
      grading:
        "Оценка «отлично» выставляется обучающемуся, который полно и правильно выполнил все предусмотренные виды учебной работы, продемонстрировал глубокое понимание учебного материала и допускает не более незначительных неточностей.\n\nОценка «хорошо» выставляется обучающемуся, который выполнил предусмотренные виды учебной работы и в целом правильно усвоил материал, но допускает отдельные неточности и несущественные ошибки.\n\nОценка «удовлетворительно» выставляется обучающемуся, который выполнил основные виды учебной работы, но демонстрирует ограниченное понимание материала и допускает заметные ошибки.\n\nОценка «неудовлетворительно» выставляется обучающемуся, который не выполнил предусмотренные виды учебной работы или допустил существенные ошибки, свидетельствующие о неосвоении дисциплины.",
      assessment:
        "Промежуточная аттестация проводится в форме дифференцированного зачета. Итоговая оценка определяется по результатам выполнения предусмотренных видов учебной работы и итогового контроля.",
    };
  }

  if (form.includes("зач")) {
    return {
      control:
        "Текущий контроль успеваемости обучающихся осуществляется в ходе контактной работы и самостоятельной работы обучающихся. Используются устный опрос, проверка выполненных заданий, проверка лабораторных и практических работ, тестирование и иные формы контроля, предусмотренные рабочей программой дисциплины.",
      controlConditions:
        "Зачет выставляется обучающемуся по результатам выполнения всех видов учебной работы, предусмотренных рабочей программой дисциплины, с учетом результатов текущего контроля, выполнения заданий для самостоятельной работы и посещаемости. При пропуске без уважительной причины более 50% занятий обучающийся не аттестуется. Обязательным условием получения зачета является выполнение и защита лабораторных работ при их наличии, а также успешное прохождение предусмотренных форм текущего контроля.",
      grading:
        "Оценка «зачтено» выставляется обучающемуся, который выполнил все предусмотренные виды учебной работы, продемонстрировал знания, умения и навыки на уровне, достаточном для освоения дисциплины, и допускает только незначительные ошибки.\n\nОценка «не зачтено» выставляется обучающемуся, который не выполнил один или несколько обязательных видов учебной работы, допускает существенные ошибки и не демонстрирует необходимый уровень освоения дисциплины.",
      assessment:
        "Промежуточная аттестация проводится в форме зачета. Решение о выставлении зачета принимается на основании совокупности результатов текущего контроля и выполнения обязательных видов учебной работы.",
    };
  }

  return null;
}

function applyControlTemplateToSections(
  sections: DraftSections,
  controlForm: string
): DraftSections {
  const template = getControlTemplate(controlForm);
  if (!template) return sections;

  return {
    ...sections,
    ...template,
  };
}

function applyControlTemplateToDraft(draft: RpdDraft): RpdDraft {
  return {
    ...draft,
    sections: applyControlTemplateToSections(
      draft.sections ?? createEmptySections(),
      draft.titlePage?.controlForm ?? ""
    ),
  };
}

function cardStyle(): CSSProperties {
  return {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 16,
    padding: 16,
    boxShadow: "var(--shadow)",
  };
}

function grid2Style(): CSSProperties {
  return {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  };
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 14, color: "var(--muted)" }}>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function AreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
}) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 14, color: "var(--muted)" }}>{label}</span>
      <textarea
        rows={rows}
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function extractCompetencyCodesFromText(text: string) {
  const matches = text.match(/(?:УК|ОПК|ПК)-\d+/g) ?? [];
  return uniqueStrings(matches);
}

function formatCompetencyText(codes: string[]) {
  const blocks = uniqueStrings(codes)
    .map((code) => findCompetencyByCode(code))
    .filter(Boolean)
    .map((item) => {
      if (!item) return "";

      const lines = [
        `${item.code} — ${item.name}`,
        ...item.indicators.map((indicator) => {
          return `${indicator.code} — ${indicator.text}`;
        }),
      ];

      return lines.join("\n");
    })
    .filter(Boolean);

  return blocks.join("\n\n");
}

function normalizeCompetencySections(sections: DraftSections): DraftSections {
  const text = (
    sections.goalsCompetencies?.trim() || sections.fosCompetencies?.trim() || ""
  ).trim();

  return {
    ...sections,
    goalsCompetencies: text,
    fosCompetencies: text,
  };
}

function mergePreviousDraft(previous: RpdDraft, discipline: Discipline): RpdDraft {
  const base = createDraftFromDiscipline(discipline);
  const mergedSections = normalizeCompetencySections({
    ...base.sections,
    ...previous.sections,
  });

  return {
    ...base,
    goal: previous.goal || "",
    tasks: previous.tasks || "",
    titlePage: {
      ...base.titlePage,
      ...previous.titlePage,
      year: base.titlePage.year || previous.titlePage?.year || "",
      semesterLabel:
        base.titlePage.semesterLabel || previous.titlePage?.semesterLabel || "",
      controlForm:
        base.titlePage.controlForm || previous.titlePage?.controlForm || "",
    },
    approval: {
      ...base.approval,
      ...previous.approval,
    },
    sections: mergedSections,
    workload:
      Array.isArray(previous.workload) && previous.workload.length
        ? previous.workload
        : base.workload,
    thematicPlan:
      Array.isArray(previous.thematicPlan) && previous.thematicPlan.length
        ? previous.thematicPlan
        : base.thematicPlan,
    updatedAt: new Date().toISOString(),
  };
}

export default function DisciplinePage() {
  const { index } = useParams();

  const [items, setItems] = useState<Discipline[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [draftGoal, setDraftGoal] = useState("");
  const [draftTasks, setDraftTasks] = useState("");
  const [draftTitlePage, setDraftTitlePage] = useState<DraftTitlePage>(
    createEmptyTitlePage()
  );
  const [draftApproval, setDraftApproval] = useState<DraftApproval>(
    createEmptyApproval()
  );
  const [draftSections, setDraftSections] = useState<DraftSections>(
    createEmptySections()
  );
  const [workloadRows, setWorkloadRows] = useState<WorkloadRow[]>([]);
  const [thematicPlanRows, setThematicPlanRows] = useState<ThematicPlanRow[]>([]);
  const [selectedCompetencyCodes, setSelectedCompetencyCodes] = useState<string[]>(
    []
  );

  const [hasDraft, setHasDraft] = useState(false);
  const [recordLoading, setRecordLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [previousLoading, setPreviousLoading] = useState(false);

  useEffect(() => {
    if (!index) return;

    (async () => {
      try {
        setLoading(true);
        setError("");
        const list = await getDisciplines();
        setItems(Array.isArray(list) ? list : []);
      } catch (e: any) {
        setError(e?.message ?? "Ошибка");
      } finally {
        setLoading(false);
      }
    })();
  }, [index]);

  const discipline = useMemo(() => {
    if (!index) return null;

    let d = items.find((x) => String((x as any).index) === String(index));
    if (d) return d;

    d = items.find((x) => String((x as any).index ?? "").includes(String(index)));
    return d ?? null;
  }, [items, index]);

  function applyDraftState(draft: RpdDraft | null) {
    if (!draft) {
      setHasDraft(false);
      setDraftGoal("");
      setDraftTasks("");
      setDraftTitlePage(createEmptyTitlePage());
      setDraftApproval(createEmptyApproval());
      setDraftSections(createEmptySections());
      setWorkloadRows([]);
      setThematicPlanRows([]);
      setSelectedCompetencyCodes([]);
      return;
    }

    const normalizedSections = normalizeCompetencySections(
      draft.sections ?? createEmptySections()
    );
    const codes = extractCompetencyCodesFromText(
      normalizedSections.goalsCompetencies || normalizedSections.fosCompetencies
    );

    setHasDraft(true);
    setDraftGoal(draft.goal || "");
    setDraftTasks(draft.tasks || "");
    setDraftTitlePage(draft.titlePage ?? createEmptyTitlePage());
    setDraftApproval(draft.approval ?? createEmptyApproval());
    setDraftSections(normalizedSections);
    setWorkloadRows(draft.workload ?? []);
    setThematicPlanRows(draft.thematicPlan ?? []);
    setSelectedCompetencyCodes(codes);
  }

  useEffect(() => {
    if (!index) return;

    const localDraft = loadDraft(index, discipline ?? undefined);
    applyDraftState(localDraft);
  }, [index, discipline]);

  useEffect(() => {
    if (!index || !discipline) return;

    let cancelled = false;

    (async () => {
      try {
        setRecordLoading(true);
        const response = await getCurrentRpdRecord(index);
        if (cancelled) return;

        const dbDraft = response.record?.draft ?? null;
        if (dbDraft) {
          saveDraft(dbDraft);
          applyDraftState(dbDraft);
        }
      } catch (e) {
        if (!cancelled) {
          console.error("LOAD CURRENT RPD ERROR:", e);
        }
      } finally {
        if (!cancelled) {
          setRecordLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [index, discipline]);

  const hours = (discipline as any)?.hours || {};
  const semesters = ((discipline as any)?.semesters || {}) as Record<string, number>;
  const lectures = num(hours.lectures);
  const practice = num(hours.practice);
  const labs = num(hours.labs);
  const total = num(hours.total);
  const selfStudy = Math.max(0, total - lectures - practice - labs);

  const buildDraft = (): RpdDraft | null => {
    if (!discipline || !index) return null;

    const base = loadDraft(index, discipline) ?? createDraftFromDiscipline(discipline);
    const syncedSections = normalizeCompetencySections(draftSections);

    return {
      ...base,
      goal: draftGoal,
      tasks: draftTasks,
      titlePage: draftTitlePage,
      approval: draftApproval,
      sections: syncedSections,
      workload: workloadRows,
      thematicPlan: thematicPlanRows,
      updatedAt: new Date().toISOString(),
    };
  };

  const onCreateDraft = () => {
    if (!discipline) return;

    const d = applyControlTemplateToDraft(createDraftFromDiscipline(discipline));
    saveDraft(d);
    applyDraftState(d);
    setError("");
  };

  const onResetForm = () => {
    if (!discipline) return;

    const d = applyControlTemplateToDraft(createDraftFromDiscipline(discipline));
    saveDraft(d);
    applyDraftState(d);
    setError("");
  };

  const onSaveDraft = async () => {
    if (!index) return;

    const d = buildDraft();
    if (!d) return;

    try {
      setSaveLoading(true);
      saveDraft(d);

      const response = await saveRpdRecord(index, d);
      const saved = response.record?.draft ?? d;

      saveDraft(saved);
      applyDraftState(saved);
      setError("");
    } catch (e) {
      console.error("SAVE RPD ERROR:", e);
      saveDraft(d);
      applyDraftState(d);
      setError("Не удалось сохранить в БД. Локальный черновик сохранён.");
    } finally {
      setSaveLoading(false);
    }
  };

  const onFillFromPrevious = async () => {
    if (!index || !discipline) return;

    try {
      setPreviousLoading(true);
      const response = await getPreviousRpdRecord(index);
      const previousDraft = response.record?.draft ?? null;

      if (!previousDraft) {
        setError("Прошлогодняя запись не найдена.");
        return;
      }

      const merged = mergePreviousDraft(previousDraft, discipline);
      saveDraft(merged);
      applyDraftState(merged);
      setError("");
    } catch (e) {
      console.error("LOAD PREVIOUS RPD ERROR:", e);
      setError("Не удалось подтянуть данные с прошлого года.");
    } finally {
      setPreviousLoading(false);
    }
  };

  const onApplyControlTemplate = () => {
    const template = getControlTemplate(draftTitlePage.controlForm);

    if (!template) {
      setError("Для этой формы контроля шаблон не задан.");
      return;
    }

    setDraftSections((prev) => ({
      ...prev,
      ...template,
    }));
    setError("");
  };

  const onApplySelectedCompetencies = () => {
    if (!selectedCompetencyCodes.length) {
      setError("Выбери хотя бы одну компетенцию.");
      return;
    }

    const formatted = formatCompetencyText(selectedCompetencyCodes);

    if (!formatted.trim()) {
      setError("Не удалось собрать текст компетенций.");
      return;
    }

    setDraftSections((prev) =>
      normalizeCompetencySections({
        ...prev,
        goalsCompetencies: formatted,
        fosCompetencies: formatted,
      })
    );
    setError("");
  };

  const onClearSelectedCompetencies = () => {
    setSelectedCompetencyCodes([]);
    setDraftSections((prev) =>
      normalizeCompetencySections({
        ...prev,
        goalsCompetencies: "",
        fosCompetencies: "",
      })
    );
    setError("");
  };

  const onExportWord = () => {
    const d = buildDraft();
    if (!d) return;
    exportDraftToWord(d);
  };

  function updateTitlePage<K extends keyof DraftTitlePage>(
    key: K,
    value: DraftTitlePage[K]
  ) {
    setDraftTitlePage((prev) => ({ ...prev, [key]: value }));
  }

  function updateApproval<K extends keyof DraftApproval>(
    key: K,
    value: DraftApproval[K]
  ) {
    setDraftApproval((prev) => ({ ...prev, [key]: value }));
  }

  function updateSection<K extends keyof DraftSections>(
    key: K,
    value: DraftSections[K]
  ) {
    setDraftSections((prev) => {
      if (key === "goalsCompetencies" || key === "fosCompetencies") {
        return normalizeCompetencySections({
          ...prev,
          goalsCompetencies: String(value ?? ""),
          fosCompetencies: String(value ?? ""),
        });
      }

      return {
        ...prev,
        [key]: value,
      };
    });

    if (key === "goalsCompetencies" || key === "fosCompetencies") {
      setSelectedCompetencyCodes(extractCompetencyCodesFromText(String(value ?? "")));
    }
  }

  return (
    <div>
      <h1>Дисциплина</h1>

      {loading && <p>Загрузка...</p>}
      {recordLoading && <p>Подтягиваю сохранённую запись из БД...</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {!loading && !error && !discipline && (
        <p style={{ color: "crimson" }}>
          Не найдено: <b>{index}</b>
        </p>
      )}

      {discipline && (
        <>
          <h2>
            {String((discipline as any).index)} — {String((discipline as any).name)}
          </h2>

          <div style={{ marginTop: 8 }}>
            План: всего {total} ч., лекции {lectures}, практика {practice}, лабы{" "}
            {labs}, сам. работа {selfStudy}
          </div>

          {!!Object.keys(semesters).length && (
            <div style={{ marginTop: 4 }}>
              По семестрам:{" "}
              {Object.entries(semesters)
                .filter(([, value]) => num(value) > 0)
                .sort(
                  ([a], [b]) =>
                    Number(a.replace(/^s/, "")) - Number(b.replace(/^s/, ""))
                )
                .map(
                  ([key, value]) =>
                    `${key.replace(/^s/, "")} сем. — ${value} ч.`
                )
                .join(", ")}
            </div>
          )}

          <div style={{ marginTop: 12 }}>
            {!hasDraft ? (
              <button onClick={onCreateDraft}>Создать черновик</button>
            ) : (
              <>
                <button onClick={onSaveDraft} disabled={saveLoading}>
                  {saveLoading ? "Сохраняю..." : "Сохранить в БД"}
                </button>{" "}
                <button onClick={onFillFromPrevious} disabled={previousLoading}>
                  {previousLoading ? "Подтягиваю..." : "Заполнить с прошлого года"}
                </button>{" "}
                <button onClick={onResetForm}>Сбросить форму</button>{" "}
                <button onClick={onExportWord}>📄 Скачать Word</button>
              </>
            )}
          </div>

          {hasDraft && (
            <div style={{ marginTop: 16, display: "grid", gap: 16 }}>
              <section style={cardStyle()}>
                <h3>Титульный лист</h3>
                <div style={grid2Style()}>
                  <TextField
                    label="Факультет"
                    value={draftTitlePage.faculty}
                    onChange={(value) => updateTitlePage("faculty", value)}
                  />
                  <TextField
                    label="Кафедра"
                    value={draftTitlePage.department}
                    onChange={(value) => updateTitlePage("department", value)}
                  />
                  <TextField
                    label="Направление"
                    value={draftTitlePage.direction}
                    onChange={(value) => updateTitlePage("direction", value)}
                  />
                  <TextField
                    label="Профиль"
                    value={draftTitlePage.profile}
                    onChange={(value) => updateTitlePage("profile", value)}
                  />
                  <TextField
                    label="Квалификация"
                    value={draftTitlePage.qualification}
                    onChange={(value) => updateTitlePage("qualification", value)}
                  />
                  <TextField
                    label="Форма обучения"
                    value={draftTitlePage.form}
                    onChange={(value) => updateTitlePage("form", value)}
                  />
                  <TextField
                    label="Год"
                    value={draftTitlePage.year}
                    onChange={(value) => updateTitlePage("year", value)}
                  />
                  <TextField
                    label="Семестр(ы)"
                    value={draftTitlePage.semesterLabel}
                    onChange={(value) => updateTitlePage("semesterLabel", value)}
                    placeholder="Можно оставить пустым — соберётся автоматически"
                  />
                  <TextField
                    label="Форма контроля"
                    value={draftTitlePage.controlForm}
                    onChange={(value) => updateTitlePage("controlForm", value)}
                    placeholder="зачёт / экзамен / дифзачёт"
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>Согласование и разработчик</h3>
                <div style={grid2Style()}>
                  <TextField
                    label="Кем утверждено"
                    value={draftApproval.approvedRole}
                    onChange={(value) => updateApproval("approvedRole", value)}
                  />
                  <TextField
                    label="Утвердил"
                    value={draftApproval.approvedBy}
                    onChange={(value) => updateApproval("approvedBy", value)}
                  />
                  <TextField
                    label="Дата утверждения"
                    value={draftApproval.approveDate}
                    onChange={(value) => updateApproval("approveDate", value)}
                  />
                  <TextField
                    label="Должность разработчика"
                    value={draftApproval.developerRole}
                    onChange={(value) => updateApproval("developerRole", value)}
                  />
                  <TextField
                    label="Разработчик"
                    value={draftApproval.developerName}
                    onChange={(value) => updateApproval("developerName", value)}
                  />
                  <TextField
                    label="Согласовано — должность"
                    value={draftApproval.agreedRole}
                    onChange={(value) => updateApproval("agreedRole", value)}
                  />
                  <TextField
                    label="Согласовано — ФИО"
                    value={draftApproval.agreedBy}
                    onChange={(value) => updateApproval("agreedBy", value)}
                  />
                  <TextField
                    label="Согласовано — дата"
                    value={draftApproval.agreedDate}
                    onChange={(value) => updateApproval("agreedDate", value)}
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>1. Цель, задачи и планируемые результаты освоения дисциплины</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <AreaField
                    label="1.1. Цель дисциплины"
                    value={draftGoal}
                    onChange={setDraftGoal}
                    rows={4}
                  />
                  <AreaField
                    label="1.2. Задачи дисциплины"
                    value={draftTasks}
                    onChange={setDraftTasks}
                    rows={4}
                  />

                  <div style={{ display: "grid", gap: 8 }}>
                    <label style={{ display: "grid", gap: 6 }}>
                      <span style={{ fontSize: 14, color: "var(--muted)" }}>
                        Выбор компетенций из справочника
                      </span>
                      <select
                        multiple
                        value={selectedCompetencyCodes}
                        onChange={(e) => {
                          const values = Array.from(e.target.selectedOptions).map(
                            (option) => option.value
                          );
                          setSelectedCompetencyCodes(values);
                        }}
                        style={{ minHeight: 220 }}
                      >
                        {competencyItems.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.code} — {item.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button type="button" onClick={onApplySelectedCompetencies}>
                        Подставить выбранные компетенции в 1.3 и 7.0.1
                      </button>
                      <button type="button" onClick={onClearSelectedCompetencies}>
                        Очистить компетенции
                      </button>
                    </div>

                    <div style={{ fontSize: 13, color: "var(--muted)" }}>
                      Можно выбрать несколько компетенций. Индикаторы подставятся
                      автоматически, а пункты 1.3 и 7.0.1 будут одинаковыми.
                    </div>
                  </div>

                  <AreaField
                    label="1.3. Компетенции и индикаторы"
                    value={draftSections.goalsCompetencies}
                    onChange={(value) => updateSection("goalsCompetencies", value)}
                    placeholder="Здесь можно и вручную править текст, но 7.0.1 будет синхронизироваться с этим полем"
                    rows={12}
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>2. Место дисциплины в структуре образовательной программы</h3>
                <AreaField
                  label="2.1. Описание места дисциплины"
                  value={draftSections.place}
                  onChange={(value) => updateSection("place", value)}
                  rows={4}
                />
              </section>

              <section style={cardStyle()}>
                <h3>3. Структура и содержание дисциплины</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <AreaField
                    label="3.0. Общая характеристика структуры и содержания"
                    value={draftSections.structure}
                    onChange={(value) => updateSection("structure", value)}
                    rows={4}
                  />
                </div>
              </section>

              <WorkloadTable
                rows={workloadRows}
                onChange={setWorkloadRows}
                disciplineHours={{ total, lectures, practice, labs }}
                semesterPlan={semesters}
              />

              <ThematicPlanTable
                rows={thematicPlanRows}
                onChange={setThematicPlanRows}
                planned={{ total, lectures, practice, labs, selfStudy }}
              />

              <section style={cardStyle()}>
                <h3>3.3–3.5. Содержание дисциплины</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <AreaField
                    label="3.3. Содержание разделов дисциплины"
                    value={draftSections.content}
                    onChange={(value) => updateSection("content", value)}
                    placeholder="Каждый раздел — отдельным абзацем. Первая строка блока будет заголовком."
                    rows={8}
                  />
                  <AreaField
                    label="3.4.1. Тематика семинарских / практических занятий"
                    value={draftSections.seminars}
                    onChange={(value) => updateSection("seminars", value)}
                    placeholder="По одной теме на строку"
                    rows={5}
                  />
                  <AreaField
                    label="3.4.2. Тематика лабораторных занятий"
                    value={draftSections.labTopicsText}
                    onChange={(value) => updateSection("labTopicsText", value)}
                    placeholder="По одной теме на строку"
                    rows={5}
                  />
                  <AreaField
                    label="3.5. Тематика курсовых проектов (курсовых работ)"
                    value={draftSections.courseWork}
                    onChange={(value) => updateSection("courseWork", value)}
                    rows={3}
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>4. Учебно-методическое и информационное обеспечение дисциплины</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <AreaField
                    label="4.1. Нормативные документы"
                    value={draftSections.normDocs}
                    onChange={(value) => updateSection("normDocs", value)}
                    rows={4}
                  />
                  <AreaField
                    label="4.2. Основная литература"
                    value={draftSections.mainLit}
                    onChange={(value) => updateSection("mainLit", value)}
                    rows={4}
                  />
                  <AreaField
                    label="4.3. Дополнительная литература"
                    value={draftSections.addLit}
                    onChange={(value) => updateSection("addLit", value)}
                    rows={4}
                  />
                  <AreaField
                    label="4.4. Электронные образовательные ресурсы"
                    value={draftSections.eRes}
                    onChange={(value) => updateSection("eRes", value)}
                    rows={4}
                  />
                  <AreaField
                    label="4.5. Программное обеспечение"
                    value={draftSections.software}
                    onChange={(value) => updateSection("software", value)}
                    rows={4}
                  />
                  <AreaField
                    label="4.6. Базы данных и справочные системы"
                    value={draftSections.databases}
                    onChange={(value) => updateSection("databases", value)}
                    rows={4}
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>5. Материально-техническое обеспечение</h3>
                <AreaField
                  label="5.1. Материально-техническое обеспечение"
                  value={draftSections.material}
                  onChange={(value) => updateSection("material", value)}
                  rows={4}
                />
              </section>

              <section style={cardStyle()}>
                <h3>6. Методические рекомендации</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <AreaField
                    label="6.0. Общие методические рекомендации"
                    value={draftSections.methods}
                    onChange={(value) => updateSection("methods", value)}
                    rows={4}
                  />
                  <AreaField
                    label="6.1. Методические рекомендации для преподавателя по организации обучения"
                    value={draftSections.methodsTeacher}
                    onChange={(value) => updateSection("methodsTeacher", value)}
                    rows={4}
                  />
                  <AreaField
                    label="6.2. Методические указания для обучающихся по освоению дисциплины"
                    value={draftSections.methodsStudent}
                    onChange={(value) => updateSection("methodsStudent", value)}
                    rows={4}
                  />
                </div>
              </section>

              <section style={cardStyle()}>
                <h3>7. Фонд оценочных средств</h3>
                <div style={{ display: "grid", gap: 12 }}>
                  <div>
                    <button type="button" onClick={onApplyControlTemplate}>
                      Подставить шаблон по форме контроля
                    </button>
                  </div>

                  <AreaField
                    label="7.0. Общая характеристика ФОС"
                    value={draftSections.fos}
                    onChange={(value) => updateSection("fos", value)}
                    rows={4}
                  />
                  <AreaField
                    label="7.0.1. Компетенции для ФОС"
                    value={draftSections.fosCompetencies}
                    onChange={() => {}}
                    placeholder="Поле синхронизируется с пунктом 1.3"
                    rows={12}
                    readOnly
                  />
                  <AreaField
                    label="7.1. Методы контроля и оценивания"
                    value={draftSections.control}
                    onChange={(value) => updateSection("control", value)}
                    rows={4}
                  />
                  <AreaField
                    label="7.1.1. Условия допуска / проведения контроля"
                    value={draftSections.controlConditions}
                    onChange={(value) => updateSection("controlConditions", value)}
                    rows={6}
                  />
                  <AreaField
                    label="7.2. Шкала и критерии оценивания"
                    value={draftSections.grading}
                    onChange={(value) => updateSection("grading", value)}
                    rows={10}
                  />
                  <AreaField
                    label="7.3. Общие материалы для промежуточной аттестации"
                    value={draftSections.assessment}
                    onChange={(value) => updateSection("assessment", value)}
                    rows={4}
                  />
                  <AreaField
                    label="7.3.1. Текущий контроль (вопросы)"
                    value={draftSections.assessmentCurrentQuestions}
                    onChange={(value) =>
                      updateSection("assessmentCurrentQuestions", value)
                    }
                    rows={6}
                  />
                  <AreaField
                    label="7.3.2. Банк тестовых вопросов"
                    value={draftSections.assessmentTestBank}
                    onChange={(value) =>
                      updateSection("assessmentTestBank", value)
                    }
                    rows={8}
                  />
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}