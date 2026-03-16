// frontend/src/components/TopicsTable.tsx

import { useMemo } from "react";

export type TopicRow = {
  topic: string;
  hours: number;
};

type Props = {
  title: string;
  rows: TopicRow[];
  onChange: (rows: TopicRow[]) => void;
  plannedHours: number;
};

function num(x: unknown) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

export default function TopicsTable({
  title,
  rows,
  onChange,
  plannedHours,
}: Props) {
  const total = useMemo(
    () => rows.reduce((sum, r) => sum + num(r.hours), 0),
    [rows]
  );

  const isExact = total === plannedHours;
  const isOverflow = total > plannedHours;
  const isUnder = total < plannedHours;

  const addRow = () => {
    onChange([...rows, { topic: "", hours: 0 }]);
  };

  const updateRow = (index: number, field: "topic" | "hours", value: any) => {
    const copy = [...rows];
    copy[index] = {
      ...copy[index],
      [field]: field === "hours" ? num(value) : value,
    };
    onChange(copy);
  };

  const removeRow = (index: number) => {
    const copy = rows.filter((_, i) => i !== index);
    onChange(copy);
  };

  return (
    <div style={{ marginTop: 32 }}>
      <h2>{title}</h2>

      <table style={{ width: "100%", marginBottom: 12 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Тема</th>
            <th style={{ width: 120 }}>Часы</th>
            <th style={{ width: 60 }} />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td>
                <input
                  type="text"
                  value={row.topic}
                  onChange={(e) =>
                    updateRow(i, "topic", e.target.value)
                  }
                  style={{ width: "100%" }}
                />
              </td>
              <td>
                <input
                  type="number"
                  value={row.hours}
                  onChange={(e) =>
                    updateRow(i, "hours", e.target.value)
                  }
                  style={{ width: "100%" }}
                />
              </td>
              <td>
                <button onClick={() => removeRow(i)}>✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button onClick={addRow}>+ Добавить строку</button>

      <div style={{ marginTop: 12, fontWeight: 500 }}>
        Итог: {total} / {plannedHours}{" "}
        {isExact && <span style={{ color: "limegreen" }}>✔</span>}
        {isOverflow && <span style={{ color: "red" }}>❌ Превышение</span>}
        {isUnder && total > 0 && (
          <span style={{ color: "orange" }}>⚠ Не хватает часов</span>
        )}
      </div>
    </div>
  );
}