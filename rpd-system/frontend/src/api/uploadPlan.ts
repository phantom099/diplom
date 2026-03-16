import { httpUpload } from "./http";
import type { UploadPlanResponse, Discipline } from "../types/discipline";

export async function uploadPlan(file: File) {
  const fd = new FormData();
  // ВАЖНО: имя поля должно совпадать с multer.single('file') на бэке
  fd.append("file", file);

  const json = await httpUpload<UploadPlanResponse | Discipline[]>(
    "/api/upload-plan",
    fd
  );

  // универсально: если бэк вернул массив напрямую
  if (Array.isArray(json)) {
    return { disciplines: json };
  }
  return json;
}
