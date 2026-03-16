import { httpJSON } from "./http";

export type Dictionary = {
  id: number;
  key: string;
  title: string;
  options: { value: string; label: string }[];
};

export function getDictionaries() {
  return httpJSON<Dictionary[]>("/api/dictionaries");
}
