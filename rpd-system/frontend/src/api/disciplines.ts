import { httpJSON } from "./http";
import type { Discipline } from "../types/discipline";

export function getDisciplines() {
  return httpJSON<Discipline[]>("/api/disciplines");
}

export function getDiscipline(index: string) {
  return httpJSON<Discipline>(`/api/disciplines/${encodeURIComponent(index)}`);
}
