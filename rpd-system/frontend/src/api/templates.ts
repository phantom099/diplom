import { httpJSON } from "./http";

export type TemplateField =
  | { key: string; label: string; type: "text_list" }
  | { key: string; label: string; type: "select"; dictionaryKey: string; multi: boolean };

export type TemplateSchema = {
  version: number;
  fields: TemplateField[];
  topics?: boolean;
};

export type Template = {
  id: number;
  name: string;
  schema: TemplateSchema;
  updated_at: string;
};

export function getTemplate(id: number) {
  return httpJSON<Template>(`/api/templates/${id}`);
}
