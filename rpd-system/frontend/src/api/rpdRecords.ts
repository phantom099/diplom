import { httpJSON } from "./http";
import type { RpdDraft } from "./rpdDraft";

export type RpdRecord = {
  id: number;
  disciplineIndex: string;
  disciplineName: string;
  planYear: number | null;
  planYearLabel: string;
  direction: string;
  profile: string;
  qualification: string;
  studyForm: string;
  faculty: string;
  department: string;
  controlForm: string;
  semesterLabel: string;
  createdAt: string;
  updatedAt: string;
  draft: RpdDraft;
};

export type RpdRecordResponse = {
  message?: string;
  record: RpdRecord | null;
};

export function getCurrentRpdRecord(index: string) {
  return httpJSON<RpdRecordResponse>(`/api/rpd-records/current/${encodeURIComponent(index)}`);
}

export function getPreviousRpdRecord(index: string) {
  return httpJSON<RpdRecordResponse>(`/api/rpd-records/previous/${encodeURIComponent(index)}`);
}

export function saveRpdRecord(index: string, draft: RpdDraft) {
  return httpJSON<RpdRecordResponse>(`/api/rpd-records/${encodeURIComponent(index)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ draft }),
  });
}