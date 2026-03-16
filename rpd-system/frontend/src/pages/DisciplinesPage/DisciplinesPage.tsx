import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDisciplines } from "../../api/disciplines";
import type { Discipline } from "../../types/discipline";

export default function DisciplinesPage() {
  const [items, setItems] = useState<Discipline[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError("");
        const data = await getDisciplines();
        setItems(Array.isArray(data) ? data : []);
      } catch (e: any) {
        setError(e?.message ?? "Ошибка");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Дисциплины</h1>
      {loading && <p>Загрузка...</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {!loading && !error && (
        <div style={{ display: "grid", gap: 10 }}>
          {items.map((d, i) => {
            const idx = String(d.index ?? i);
            return (
              <Link
                key={idx}
                to={`/discipline/${encodeURIComponent(idx)}`}
                style={{
                  padding: 12,
                  border: "1px solid #ddd",
                  borderRadius: 10,
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                <b>{String(d.index ?? "")}</b> — {String(d.name ?? "")}
              </Link>
            );
          })}
          {!items.length && (
            <p style={{ opacity: 0.7 }}>
              Пока пусто. Сначала загрузи Excel на странице “Загрузка плана”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
