import { useMemo } from "react";
import { newId, type ThematicPlanRow } from "../api/rpdDraft";

type Props = {
  rows: ThematicPlanRow[];
  onChange: (rows: ThematicPlanRow[]) => void;
  planned: {
    lectures: number;
    practice: number;
    labs: number;
    selfStudy: number;
    total: number;
  };
};

function num(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeRows(rows: ThematicPlanRow[]): ThematicPlanRow[] {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [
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
    ];
  }

  return rows.map((row) => ({
    id: String(row.id ?? newId()),
    rowType: row.rowType === "section" ? "section" : "topic",
    title: String(row.title ?? ""),
    lectures: num(row.lectures),
    practice: num(row.practice),
    labs: num(row.labs),
    selfStudy: num(row.selfStudy),
  }));
}

function getSectionTotals(rows: ThematicPlanRow[], sectionId: string) {
  const startIndex = rows.findIndex((row) => row.id === sectionId);
  if (startIndex === -1) {
    return { lectures: 0, practice: 0, labs: 0, selfStudy: 0 };
  }

  const totals = { lectures: 0, practice: 0, labs: 0, selfStudy: 0 };

  for (let i = startIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.rowType === "section") break;
    totals.lectures += num(row.lectures);
    totals.practice += num(row.practice);
    totals.labs += num(row.labs);
    totals.selfStudy += num(row.selfStudy);
  }

  return totals;
}

export default function ThematicPlanTable({ rows, onChange, planned }: Props) {
  const normalizedRows = useMemo(() => normalizeRows(rows), [rows]);

  const totals = useMemo(
    () =>
      normalizedRows.reduce(
        (acc, row) => {
          if (row.rowType !== "topic") return acc;
          acc.lectures += num(row.lectures);
          acc.practice += num(row.practice);
          acc.labs += num(row.labs);
          acc.selfStudy += num(row.selfStudy);
          return acc;
        },
        { lectures: 0, practice: 0, labs: 0, selfStudy: 0 }
      ),
    [normalizedRows]
  );

  function updateRow(id: string, field: keyof ThematicPlanRow, value: string) {
    onChange(
      normalizedRows.map((row) => {
        if (row.id !== id) return row;
        if (field === "title") return { ...row, title: value };
        if (row.rowType === "section") return row;
        return { ...row, [field]: num(value) };
      })
    );
  }

  function addSection() {
    const count = normalizedRows.filter((row) => row.rowType === "section").length + 1;
    onChange([
      ...normalizedRows,
      {
        id: newId(),
        rowType: "section",
        title: `Раздел ${count}`,
        lectures: 0,
        practice: 0,
        labs: 0,
        selfStudy: 0,
      },
    ]);
  }

  function addTopic(afterId?: string) {
    const newRow: ThematicPlanRow = {
      id: newId(),
      rowType: "topic",
      title: "",
      lectures: 0,
      practice: 0,
      labs: 0,
      selfStudy: 0,
    };

    if (!afterId) {
      onChange([...normalizedRows, newRow]);
      return;
    }

    const index = normalizedRows.findIndex((row) => row.id === afterId);
    if (index === -1) {
      onChange([...normalizedRows, newRow]);
      return;
    }

    let insertAt = index + 1;
    while (insertAt < normalizedRows.length && normalizedRows[insertAt].rowType !== "section") {
      insertAt += 1;
    }

    const next = [...normalizedRows];
    next.splice(insertAt, 0, newRow);
    onChange(next);
  }

  function removeRow(id: string) {
    const index = normalizedRows.findIndex((row) => row.id === id);
    if (index === -1) return;

    if (normalizedRows[index].rowType === "section") {
      let end = index + 1;
      while (end < normalizedRows.length && normalizedRows[end].rowType !== "section") {
        end += 1;
      }
      const next = [...normalizedRows];
      next.splice(index, end - index);
      onChange(next);
      return;
    }

    onChange(normalizedRows.filter((row) => row.id !== id));
  }

  const totalHours = totals.lectures + totals.practice + totals.labs + totals.selfStudy;

  return (
    <section style={{ marginBottom: 24 }}>
      <h3>3.2.1 Тематический план</h3>

      <table width="100%" border={1} cellPadding={6}>
        <thead>
          <tr>
            <th>Раздел / тема</th>
            <th style={{ width: 110 }}>Лекции</th>
            <th style={{ width: 110 }}>Практика</th>
            <th style={{ width: 110 }}>Лабы</th>
            <th style={{ width: 130 }}>Сам. работа</th>
            <th style={{ width: 90 }}></th>
          </tr>
        </thead>
        <tbody>
          {normalizedRows.map((row) => {
            const isSection = row.rowType === "section";
            const sectionTotals = isSection ? getSectionTotals(normalizedRows, row.id) : null;

            return (
              <tr key={row.id} style={isSection ? { background: "rgba(255,255,255,0.06)" } : undefined}>
                <td>
                  <input
                    value={row.title}
                    onChange={(e) => updateRow(row.id, "title", e.target.value)}
                    style={{ width: "100%", fontWeight: isSection ? 700 : 400 }}
                    placeholder={isSection ? "Название раздела" : "Название темы"}
                  />
                </td>
                <td>
                  {isSection ? (
                    sectionTotals?.lectures ?? 0
                  ) : (
                    <input
                      type="number"
                      min={0}
                      value={row.lectures}
                      onChange={(e) => updateRow(row.id, "lectures", e.target.value)}
                      style={{ width: "100%" }}
                    />
                  )}
                </td>
                <td>
                  {isSection ? (
                    sectionTotals?.practice ?? 0
                  ) : (
                    <input
                      type="number"
                      min={0}
                      value={row.practice}
                      onChange={(e) => updateRow(row.id, "practice", e.target.value)}
                      style={{ width: "100%" }}
                    />
                  )}
                </td>
                <td>
                  {isSection ? (
                    sectionTotals?.labs ?? 0
                  ) : (
                    <input
                      type="number"
                      min={0}
                      value={row.labs}
                      onChange={(e) => updateRow(row.id, "labs", e.target.value)}
                      style={{ width: "100%" }}
                    />
                  )}
                </td>
                <td>
                  {isSection ? (
                    sectionTotals?.selfStudy ?? 0
                  ) : (
                    <input
                      type="number"
                      min={0}
                      value={row.selfStudy}
                      onChange={(e) => updateRow(row.id, "selfStudy", e.target.value)}
                      style={{ width: "100%" }}
                    />
                  )}
                </td>
                <td>
                  {isSection && (
                    <button onClick={() => addTopic(row.id)} style={{ marginRight: 4 }}>
                      ＋тема
                    </button>
                  )}
                  <button onClick={() => removeRow(row.id)}>✕</button>
                </td>
              </tr>
            );
          })}

          <tr>
            <td>
              <b>Итого</b>
            </td>
            <td>{totals.lectures}</td>
            <td>{totals.practice}</td>
            <td>{totals.labs}</td>
            <td>{totals.selfStudy}</td>
            <td>{totalHours}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
        <button onClick={addSection}>➕ Добавить раздел</button>
        <button onClick={() => addTopic()}>➕ Добавить тему в конец</button>
      </div>

      <div style={{ marginTop: 8 }}>
        План: лекции {planned.lectures}, практика {planned.practice}, лабы {planned.labs}, сам. работа {planned.selfStudy}, всего {planned.total}
      </div>
      <div style={{ marginTop: 4 }}>
        Факт: лекции {totals.lectures}, практика {totals.practice}, лабы {totals.labs}, сам. работа {totals.selfStudy}, всего {totalHours}
      </div>
    </section>
  );
}