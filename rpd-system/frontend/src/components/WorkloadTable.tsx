import { useMemo } from "react";
import { newId, type WorkloadRow } from "../api/rpdDraft";

type Props = {
  rows: WorkloadRow[];
  onChange: (rows: WorkloadRow[]) => void;
  disciplineHours: {
    total: number;
    lectures: number;
    practice: number;
    labs: number;
  };
  semesterPlan: Record<string, number>;
};

function num(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function sortRows(rows: WorkloadRow[]) {
  return [...rows].sort((a, b) => a.semester - b.semester);
}

function semesterPlanHours(semesterPlan: Record<string, number>, semester: number) {
  return num(semesterPlan[`s${semester}`]);
}

function semesterNumbersFromPlan(semesterPlan: Record<string, number>) {
  return Object.entries(semesterPlan)
    .filter(([, value]) => num(value) > 0)
    .map(([key]) => Number(String(key).replace(/^s/, "")))
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
}

function defaultRows(
  disciplineHours: Props["disciplineHours"],
  semesterPlan: Record<string, number>
): WorkloadRow[] {
  const semNumbers = semesterNumbersFromPlan(semesterPlan);
  const selfStudy = Math.max(
    0,
    num(disciplineHours.total) - num(disciplineHours.lectures) - num(disciplineHours.practice) - num(disciplineHours.labs)
  );

  if (semNumbers.length <= 1) {
    return [
      {
        id: newId(),
        semester: semNumbers[0] ?? 1,
        lectures: num(disciplineHours.lectures),
        practice: num(disciplineHours.practice),
        labs: num(disciplineHours.labs),
        selfStudy,
        controlForm: "",
      },
    ];
  }

  return semNumbers.map((semester) => ({
    id: newId(),
    semester,
    lectures: 0,
    practice: 0,
    labs: 0,
    selfStudy: 0,
    controlForm: "",
  }));
}

function normalizeRows(
  rows: WorkloadRow[],
  disciplineHours: Props["disciplineHours"],
  semesterPlan: Record<string, number>
) {
  const normalized = Array.isArray(rows)
    ? rows
        .map((row) => ({
          id: String(row.id ?? newId()),
          semester: Math.max(1, Math.trunc(num(row.semester) || 1)),
          lectures: num(row.lectures),
          practice: num(row.practice),
          labs: num(row.labs),
          selfStudy: num(row.selfStudy),
          controlForm: String(row.controlForm ?? ""),
        }))
        .sort((a, b) => a.semester - b.semester)
    : [];

  return normalized.length ? normalized : defaultRows(disciplineHours, semesterPlan);
}

export default function WorkloadTable({ rows, onChange, disciplineHours, semesterPlan }: Props) {
  const normalizedRows = useMemo(
    () => normalizeRows(rows, disciplineHours, semesterPlan),
    [rows, disciplineHours, semesterPlan]
  );

  const totals = useMemo(
    () =>
      normalizedRows.reduce(
        (acc, row) => ({
          lectures: acc.lectures + num(row.lectures),
          practice: acc.practice + num(row.practice),
          labs: acc.labs + num(row.labs),
          selfStudy: acc.selfStudy + num(row.selfStudy),
          planned: acc.planned + semesterPlanHours(semesterPlan, row.semester),
        }),
        { lectures: 0, practice: 0, labs: 0, selfStudy: 0, planned: 0 }
      ),
    [normalizedRows, semesterPlan]
  );

  const totalHours = totals.lectures + totals.practice + totals.labs + totals.selfStudy;

  function updateRow(id: string, field: keyof WorkloadRow, value: string) {
    onChange(
      sortRows(
        normalizedRows.map((row) => {
          if (row.id !== id) return row;

          if (field === "controlForm") {
            return { ...row, controlForm: value };
          }

          return {
            ...row,
            [field]: field === "semester" ? Math.max(1, Math.trunc(num(value) || 1)) : num(value),
          };
        })
      )
    );
  }

  function addRow() {
    const nextSemester = (normalizedRows[normalizedRows.length - 1]?.semester ?? 0) + 1;
    onChange(
      sortRows([
        ...normalizedRows,
        {
          id: newId(),
          semester: nextSemester || 1,
          lectures: 0,
          practice: 0,
          labs: 0,
          selfStudy: 0,
          controlForm: "",
        },
      ])
    );
  }

  function removeRow(id: string) {
    onChange(sortRows(normalizedRows.filter((row) => row.id !== id)));
  }

  return (
    <section style={{ marginBottom: 24 }}>
      <h3>3.1 Распределение трудоёмкости по семестрам</h3>

      <table width="100%" border={1} cellPadding={6}>
        <thead>
          <tr>
            <th style={{ width: 110 }}>Семестр</th>
            <th style={{ width: 120 }}>План, ч.</th>
            <th style={{ width: 110 }}>Лекции</th>
            <th style={{ width: 110 }}>Практика</th>
            <th style={{ width: 110 }}>Лабы</th>
            <th style={{ width: 130 }}>Сам. работа</th>
            <th style={{ width: 110 }}>Факт, ч.</th>
            <th>Форма контроля</th>
            <th style={{ width: 70 }}></th>
          </tr>
        </thead>
        <tbody>
          {normalizedRows.map((row) => {
            const rowPlanned = semesterPlanHours(semesterPlan, row.semester);
            const rowTotal = num(row.lectures) + num(row.practice) + num(row.labs) + num(row.selfStudy);

            return (
              <tr key={row.id}>
                <td>
                  <input
                    type="number"
                    min={1}
                    value={row.semester}
                    onChange={(e) => updateRow(row.id, "semester", e.target.value)}
                    style={{ width: "100%" }}
                  />
                </td>
                <td>{rowPlanned || "—"}</td>
                <td>
                  <input
                    type="number"
                    min={0}
                    value={row.lectures}
                    onChange={(e) => updateRow(row.id, "lectures", e.target.value)}
                    style={{ width: "100%" }}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    value={row.practice}
                    onChange={(e) => updateRow(row.id, "practice", e.target.value)}
                    style={{ width: "100%" }}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    value={row.labs}
                    onChange={(e) => updateRow(row.id, "labs", e.target.value)}
                    style={{ width: "100%" }}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    value={row.selfStudy}
                    onChange={(e) => updateRow(row.id, "selfStudy", e.target.value)}
                    style={{ width: "100%" }}
                  />
                </td>
                <td>
                  {rowTotal} {rowPlanned > 0 ? (rowTotal === rowPlanned ? "✔" : "✖") : ""}
                </td>
                <td>
                  <input
                    value={row.controlForm}
                    onChange={(e) => updateRow(row.id, "controlForm", e.target.value)}
                    placeholder="зачёт / экзамен"
                    style={{ width: "100%" }}
                  />
                </td>
                <td>
                  <button onClick={() => removeRow(row.id)}>✕</button>
                </td>
              </tr>
            );
          })}

          <tr>
            <td>
              <b>Итого</b>
            </td>
            <td>{totals.planned || "—"}</td>
            <td>{totals.lectures}</td>
            <td>{totals.practice}</td>
            <td>{totals.labs}</td>
            <td>{totals.selfStudy}</td>
            <td>
              {totalHours} {totals.planned > 0 ? (totalHours === totals.planned ? "✔" : "✖") : ""}
            </td>
            <td></td>
            <td>Σ</td>
          </tr>
        </tbody>
      </table>

      <button onClick={addRow} style={{ marginTop: 8 }}>
        ➕ Добавить семестр
      </button>

      <div style={{ marginTop: 8 }}>
        По дисциплине: всего {disciplineHours.total} ч., лекции {disciplineHours.lectures}, практика {disciplineHours.practice}, лабы {disciplineHours.labs}, сам. работа {Math.max(0, disciplineHours.total - disciplineHours.lectures - disciplineHours.practice - disciplineHours.labs)}
      </div>
      <div style={{ marginTop: 4 }}>
        Таблица 3.1 теперь задаётся по семестрам. Служебные строки для Word должны собираться уже при экспорте.
      </div>
    </section>
  );
}