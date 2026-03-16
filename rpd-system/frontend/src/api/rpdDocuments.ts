import { httpJSON } from "./http";

export type RpdDocument = {
  discipline_idx: string;
  template_id: number;
  data: Record<string, any>;
  updated_at: string | null;
};

export function getRpdDocument(index: string, templateId = 1) {
  return httpJSON<RpdDocument>(`/api/rpd-documents/${encodeURIComponent(index)}?templateId=${templateId}`);
}

export function saveRpdDocument(index: string, data: Record<string, any>, templateId = 1) {
  return httpJSON<RpdDocument>(`/api/rpd-documents/${encodeURIComponent(index)}?templateId=${templateId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });
}

