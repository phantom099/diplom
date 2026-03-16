import { httpJSON } from "./http";

export type DisciplineContent = {
  discipline_idx: string;
  goals: string[];
  tasks: string[];
  competencies: string[];
  test_questions: string[];
};

export function getDisciplineContent(index: string) {
  return httpJSON<DisciplineContent>(`/api/disciplines/${encodeURIComponent(index)}/content`);
}

export function saveDisciplineContent(
  index: string,
  payload: Omit<DisciplineContent, "discipline_idx">
) {
  return httpJSON<{ ok: true }>(`/api/disciplines/${encodeURIComponent(index)}/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
