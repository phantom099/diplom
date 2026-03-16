import { useMemo, useState } from "react";
import type { ChangeEventHandler } from "react";
import { uploadPlan } from "../../api/uploadPlan";
import type { Discipline } from "../../types/discipline";

function columnsFrom(rows: Discipline[]) {
  if (!rows.length) return [];
  const keys = new Set<string>();
  rows.forEach((r) => Object.keys(r).forEach((k) => keys.add(k)));
  return Array.from(keys);
}

function num(x: unknown) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function hoursMismatch(d: Discipline) {
  const h = (d as any).hours || {};
  const total = num(h.total);
  const lectures = num(h.lectures);
  const practice = num(h.practice);
  const labs = num(h.labs);

  // если total = 0, считать “не проверяем”
  if (!total) return false;

  const sum = lectures + practice + labs;
  return sum !== total;
}

export default function UploadPlanPage() {
  const [file, setFile] = useState<File | null>(null);
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [raw, setRaw] = useState<unknown>(null);

  // ✅ новенькое
  const [query, setQuery] = useState("");
  const [onlyMismatch, setOnlyMismatch] = useState(false);

  const cols = useMemo(() => columnsFrom(disciplines), [disciplines]);

  const mismatchCount = useMemo(() => disciplines.filter(hoursMismatch).length, [disciplines]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return disciplines.filter((d) => {
      if (onlyMismatch && !hoursMismatch(d)) return false;
      if (!q) return true;

      const idx = String((d as any).index ?? "").toLowerCase();
      const name = String((d as any).name ?? "").toLowerCase();
      return idx.includes(q) || name.includes(q);
    });
  }, [disciplines, query, onlyMismatch]);

  const onPick: ChangeEventHandler<HTMLInputElement> = (e) => {
    setError("");
    setDisciplines([]);
    setRaw(null);

    const f = e.target.files?.[0] ?? null;
    if (!f) return setFile(null);

    const ok =
      f.name.toLowerCase().endsWith(".xlsx") ||
      f.name.toLowerCase().endsWith(".xls");

    if (!ok) {
      setFile(null);
      setError("Нужен Excel-файл (.xlsx/.xls).");
      return;
    }

    setFile(f);
  };

  const onUpload = async () => {
    if (!file) {
      setError("Выбери файл Excel.");
      return;
    }

    setLoading(true);
    setError("");
    setDisciplines([]);
    setRaw(null);

    try {
      const res = await uploadPlan(file);
      setRaw(res);

      const list = Array.isArray((res as any)?.disciplines) ? (res as any).disciplines : [];
      setDisciplines(list);

      if (!list.length) {
        setError("Файл обработан, но disciplines пустой (или другой формат ответа).");
      }
    } catch (e: any) {
      setError(e?.message ?? "Ошибка загрузки/обработки");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Загрузка учебного плана</h1>
      <p style={{ opacity: 0.75, marginTop: 0 }}>
        Excel → upload-plan → список дисциплин
      </p>

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "16px 0" }}>
        <input type="file" accept=".xlsx,.xls" onChange={onPick} />
        <button onClick={onUpload} disabled={!file || loading} style={{ padding: "8px 14px" }}>
          {loading ? "Обработка..." : "Загрузить"}
        </button>
        {file && (
          <span style={{ opacity: 0.8 }}>
            Файл: <b>{file.name}</b>
          </span>
        )}
      </div>

      {!!disciplines.length && (
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "10px 0 16px" }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по коду или названию…"
            style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #444", minWidth: 280 }}
          />
          <label style={{ display: "flex", gap: 8, alignItems: "center", userSelect: "none" }}>
            <input
              type="checkbox"
              checked={onlyMismatch}
              onChange={(e) => setOnlyMismatch(e.target.checked)}
            />
            только с несоответствием часов
          </label>

          <span style={{ opacity: 0.8 }}>
            Всего: <b>{disciplines.length}</b> · Показано: <b>{filtered.length}</b> · Несоответствий:{" "}
            <b style={{ color: mismatchCount ? "salmon" : "inherit" }}>{mismatchCount}</b>
          </span>
        </div>
      )}

      {error && (
        <div style={{ padding: 12, border: "1px solid #f3b3b3", background: "#fff5f5", borderRadius: 8 }}>
          <b>Ошибка:</b> {error}
        </div>
      )}

      {!!filtered.length && (
        <div style={{ marginTop: 16 }}>
          <h2>Дисциплины</h2>

          <div style={{ overflow: "auto", border: "1px solid #ddd", borderRadius: 8 }}>
            <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 900 }}>
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c} style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #ddd" }}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((row, i) => {
                  const bad = hoursMismatch(row);
                  return (
                    <tr key={`${String((row as any).index ?? "")}__${i}`} style={bad ? { outline: "2px solid rgba(255,120,120,0.35)" } : undefined}>
                      {cols.map((c) => {
                        const v = (row as any)[c];
                        const isObj = v && typeof v === "object";
                        return (
                          <td key={c} style={{ padding: 10, borderBottom: "1px solid #eee", verticalAlign: "top" }}>
                            {isObj ? (
                              <pre style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>
                                {JSON.stringify(v, null, 2)}
                              </pre>
                            ) : (
                              String(v ?? "")
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {raw !== null && (
            <>
              <h3 style={{ marginTop: 16 }}>Raw response (debug)</h3>
              <pre style={{ background: "#f6f7f8", padding: 12, borderRadius: 8, overflow: "auto" }}>
                {JSON.stringify(raw, null, 2)}
              </pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}
